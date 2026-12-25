import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import pino from 'pino';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_SESSIONS_DIR = path.join(__dirname, 'sessions');

function sanitizeSessionId(rawId) {
  return String(rawId || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || `wa-${Date.now()}`;
}

export function createWaManager(options = {}) {
  const sessionsDir = options.sessionsDir || DEFAULT_SESSIONS_DIR;
  const sockets = new Map();
  const runtimeState = new Map();

  function ensureRuntimeEntry(session) {
    const id = sanitizeSessionId(session.id);
    if (!runtimeState.has(id)) {
      runtimeState.set(id, {
        id,
        name: session.name || id,
        phone: session.phone || '',
        status: session.status || 'disconnected',
        qrDataUrl: null,
        lastError: null,
        updatedAt: new Date().toISOString(),
      });
    }
    return runtimeState.get(id);
  }

  function syncFromStoreSessions(storeSessions = []) {
    for (const s of storeSessions) {
      const entry = ensureRuntimeEntry(s);
      entry.name = s.name || entry.name;
      if (s.phone && !entry.phone) entry.phone = s.phone;
    }
    return listSessions(storeSessions);
  }

  function listSessions(storeSessions = []) {
    const byId = new Map();
    for (const s of storeSessions) {
      const id = sanitizeSessionId(s.id);
      const rt = runtimeState.get(id);
      byId.set(id, {
        id,
        name: s.name || rt?.name || id,
        phone: rt?.phone || s.phone || '',
        status: rt?.status || s.status || 'disconnected',
        qrDataUrl: rt?.qrDataUrl || null,
        lastError: rt?.lastError || null,
        updatedAt: rt?.updatedAt || s.updatedAt || new Date().toISOString(),
      });
    }
    for (const [id, rt] of runtimeState.entries()) {
      if (!byId.has(id)) {
        byId.set(id, { ...rt });
      }
    }
    return Array.from(byId.values());
  }

  async function startSession(session, { onStatusChange, onIncomingMessage } = {}) {
    const id = sanitizeSessionId(session.id);
    const entry = ensureRuntimeEntry({ ...session, id });
    entry.status = 'connecting';
    entry.lastError = null;
    entry.updatedAt = new Date().toISOString();

    const authPath = path.join(sessionsDir, id);
    fs.mkdirSync(authPath, { recursive: true });

    try {
      const baileys = await import('@whiskeysockets/baileys');
      const makeWASocket = baileys.default || baileys.makeWASocket;
      const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;

      const { state, saveCreds } = await useMultiFileAuthState(authPath);
      let version;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest?.version;
      } catch {
        version = undefined;
      }

      if (sockets.has(id)) {
        try {
          sockets.get(id)?.end?.(undefined);
        } catch {
          // ignore
        }
        sockets.delete(id);
      }

      const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['Urus Chat', 'Chrome', '1.0.0'],
      });

      sockets.set(id, sock);
      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
          try {
            entry.qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 1 });
            entry.status = 'qr';
            entry.updatedAt = new Date().toISOString();
            onStatusChange?.(id, { ...entry });
          } catch (err) {
            entry.lastError = err?.message || 'Gagal membentuk QR';
          }
        }
        if (connection === 'open') {
          const jid = sock.user?.id || '';
          const digits = jid.split(':')[0].split('@')[0];
          entry.phone = digits ? `+${digits}` : entry.phone;
          entry.status = 'connected';
          entry.qrDataUrl = null;
          entry.lastError = null;
          entry.updatedAt = new Date().toISOString();
          onStatusChange?.(id, { ...entry });
        } else if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          entry.status = 'disconnected';
          entry.qrDataUrl = null;
          entry.updatedAt = new Date().toISOString();
          if (statusCode === DisconnectReason.loggedOut) {
            entry.lastError = 'Perangkat logout dari WhatsApp. Silakan scan QR ulang.';
          }
          sockets.delete(id);
          onStatusChange?.(id, { ...entry });
        }
      });

      sock.ev.on('messages.upsert', (upsert) => {
        if (!onIncomingMessage) return;
        for (const msg of upsert.messages || []) {
          if (msg.key?.fromMe) continue;
          const text =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            msg.message?.imageMessage?.caption ||
            '';
          if (!text) continue;
          const remoteJid = msg.key?.remoteJid || '';
          const phone = remoteJid.replace(/@.*/, '');
          onIncomingMessage({
            sessionId: id,
            phone: phone ? `+${phone}` : '',
            pushName: msg.pushName || phone || 'Pelanggan WA',
            text,
          });
        }
      });

      return { ...entry };
    } catch (err) {
      entry.status = 'disconnected';
      entry.lastError = err?.message || 'Gagal memulai koneksi Baileys';
      entry.updatedAt = new Date().toISOString();
      onStatusChange?.(id, { ...entry });
      return { ...entry };
    }
  }

  async function disconnectSession(sessionId, { removeAuth = false } = {}) {
    const id = sanitizeSessionId(sessionId);
    const sock = sockets.get(id);
    if (sock) {
      try {
        await sock.logout?.();
      } catch {
        // fallback end
      }
      try {
        sock.end?.(undefined);
      } catch {
        // ignore
      }
      sockets.delete(id);
    }

    const entry = runtimeState.get(id);
    if (entry) {
      entry.status = 'disconnected';
      entry.qrDataUrl = null;
      entry.updatedAt = new Date().toISOString();
    }

    if (removeAuth) {
      const authPath = path.join(sessionsDir, id);
      try {
        fs.rmSync(authPath, { recursive: true, force: true });
      } catch {
        // ignore
      }
      runtimeState.delete(id);
    }

    return entry ? { ...entry } : { id, status: 'disconnected', qrDataUrl: null };
  }

  async function sendTextMessage(sessionId, phone, text) {
    const id = sanitizeSessionId(sessionId);
    const sock = sockets.get(id);
    const entry = runtimeState.get(id);
    if (!sock || entry?.status !== 'connected') {
      return { deliveredViaBaileys: false, reason: 'session-not-connected' };
    }
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) {
      return { deliveredViaBaileys: false, reason: 'invalid-phone' };
    }
    const jid = `${digits}@s.whatsapp.net`;
    await sock.sendMessage(jid, { text });
    return { deliveredViaBaileys: true, jid };
  }

  return {
    sanitizeSessionId,
    syncFromStoreSessions,
    listSessions,
    startSession,
    disconnectSession,
    sendTextMessage,
  };
}
