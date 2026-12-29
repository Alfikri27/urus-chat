import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import pino from 'pino';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_SESSIONS_DIR = path.join(__dirname, 'sessions');
const WORKER_PORT = 3894;

const STATUS_BROADCAST = 'status@broadcast';

function sanitizeSessionId(rawId) {
  return String(rawId || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || `wa-${Date.now()}`;
}

function defaultSleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (typeof timer.unref === 'function') timer.unref();
  });
}

function jidUser(jid) {
  return String(jid || '')
    .split('@')[0]
    .split(':')[0];
}

export function phoneFromJid(jid) {
  const digits = jidUser(jid).replace(/\D/g, '');
  return digits ? `+${digits}` : '';
}

export function resolveIncomingPhone(msg) {
  const remoteJid = String(msg?.key?.remoteJid || '');
  const senderPn = msg?.key?.senderPn || msg?.key?.participantPn || msg?.senderPn || '';
  if (remoteJid.endsWith('@lid') && senderPn) {
    return phoneFromJid(senderPn);
  }
  if (remoteJid.endsWith('@s.whatsapp.net') || remoteJid.endsWith('@c.us')) {
    return phoneFromJid(remoteJid);
  }
  if (senderPn) return phoneFromJid(senderPn);
  return phoneFromJid(remoteJid);
}

function unwrapMessageContent(message) {
  if (!message || typeof message !== 'object') return null;
  if (message.ephemeralMessage?.message) return unwrapMessageContent(message.ephemeralMessage.message);
  if (message.viewOnceMessage?.message) return unwrapMessageContent(message.viewOnceMessage.message);
  if (message.viewOnceMessageV2?.message) return unwrapMessageContent(message.viewOnceMessageV2.message);
  if (message.documentWithCaptionMessage?.message) {
    return unwrapMessageContent(message.documentWithCaptionMessage.message);
  }
  return message;
}

export function extractIncomingText(message) {
  const content = unwrapMessageContent(message);
  if (!content) return '';
  const text =
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    content.buttonsResponseMessage?.selectedDisplayText ||
    content.listResponseMessage?.title ||
    content.templateButtonReplyMessage?.selectedDisplayText ||
    content.buttonsMessage?.contentText ||
    '';
  if (String(text).trim()) return String(text).trim();
  if (content.imageMessage) return '[Gambar]';
  if (content.videoMessage) return '[Video]';
  if (content.audioMessage) return content.audioMessage.ptt ? '[Pesan Suara]' : '[Audio]';
  if (content.documentMessage) return '[Dokumen]';
  if (content.stickerMessage) return '[Stiker]';
  if (content.locationMessage || content.liveLocationMessage) return '[Lokasi]';
  if (content.contactMessage || content.contactsArrayMessage) return '[Kontak]';
  return '';
}

export function shouldIgnoreIncomingMessage(msg) {
  if (!msg?.key) return true;
  if (msg.key.fromMe) return true;
  const remoteJid = String(msg.key.remoteJid || '');
  if (!remoteJid || remoteJid === STATUS_BROADCAST || remoteJid.endsWith('@broadcast')) return true;
  if (remoteJid.endsWith('@g.us')) return true;
  if (msg.message?.protocolMessage || msg.message?.reactionMessage) return true;
  return false;
}

function publicSessionView(entry) {
  return {
    id: entry.id,
    name: entry.name,
    phone: entry.phone || '',
    status: entry.status || 'disconnected',
    qrDataUrl: entry.qrDataUrl || null,
    lastError: entry.lastError || null,
    updatedAt: entry.updatedAt,
    profileName: entry.profileName || '',
    profilePicUrl: entry.profilePicUrl || null,
    connectedSince: entry.connectedSince || null,
    online: Boolean(entry.online),
    workerPort: entry.workerPort || WORKER_PORT,
  };
}

export function createWaManager(options = {}) {
  const sessionsDir = options.sessionsDir || DEFAULT_SESSIONS_DIR;
  const workerPort = Number(options.workerPort || WORKER_PORT);
  const sleep = options.sleep || defaultSleep;
  const random = typeof options.random === 'function' ? options.random : Math.random;
  const loadBaileys = options.loadBaileys || (() => import('@whiskeysockets/baileys'));
  const timing = {
    restartDelayMs: 1000,
    reconnectBaseMs: 2000,
    reconnectMaxMs: 60000,
    reconnectJitterMs: 1000,
    replacedDelayMs: 45000,
    sendGapMinMs: 1200,
    sendGapMaxMs: 3500,
    readDelayMinMs: 800,
    readDelayMaxMs: 2500,
    retryDelaysMs: [2000, 5000, 10000],
    watchdogIntervalMs: 20000,
    watchdogStaleMs: 120000,
    idleUnavailableMs: 45000,
    ...(options.timing || {}),
  };

  const sockets = new Map();
  const runtimeState = new Map();
  const sessionMeta = new Map();
  const startLocks = new Map();
  const sendQueues = new Map();
  const reconnectTimers = new Map();
  let watchdogTimer = null;
  let baileysModule = null;

  function randBetween(min, max) {
    if (max <= min) return min;
    return min + random() * (max - min);
  }

  function ensureMeta(id) {
    if (!sessionMeta.has(id)) {
      sessionMeta.set(id, {
        stoppedManually: false,
        needsRescan: false,
        reconnectAttempt: 0,
        lastActivityAt: Date.now(),
        lastSendAt: 0,
        presenceUnavailable: false,
        handlers: {},
        sessionRef: { id },
        opening: false,
      });
    }
    return sessionMeta.get(id);
  }

  function metaPathFor(id) {
    return path.join(sessionsDir, id, 'urus-meta.json');
  }

  function readPersistedMeta(id) {
    try {
      const raw = fs.readFileSync(metaPathFor(id), 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writePersistedMeta(id, patch) {
    try {
      const authPath = path.join(sessionsDir, id);
      fs.mkdirSync(authPath, { recursive: true });
      const next = { ...readPersistedMeta(id), ...patch };
      fs.writeFileSync(metaPathFor(id), JSON.stringify(next, null, 2), 'utf8');
    } catch {
      // metadata akun bersifat pelengkap; jangan gagalkan sesi
    }
  }

  function credsExist(id) {
    return fs.existsSync(path.join(sessionsDir, id, 'creds.json'));
  }

  function archiveSessionFolder(id) {
    const authPath = path.join(sessionsDir, id);
    if (!fs.existsSync(authPath)) return null;
    const archived = `${authPath}.archived-${Date.now()}`;
    try {
      fs.renameSync(authPath, archived);
      return archived;
    } catch {
      return null;
    }
  }

  function ensureRuntimeEntry(session) {
    const id = sanitizeSessionId(session.id);
    if (!runtimeState.has(id)) {
      const persisted = readPersistedMeta(id);
      runtimeState.set(id, {
        id,
        name: session.name || id,
        phone: session.phone || persisted.phone || '',
        status: session.status || 'disconnected',
        qrDataUrl: null,
        lastError: null,
        updatedAt: new Date().toISOString(),
        profileName: persisted.profileName || '',
        profilePicUrl: persisted.profilePicUrl || null,
        connectedSince: persisted.connectedSince || null,
        online: false,
        workerPort,
      });
    }
    const entry = runtimeState.get(id);
    if (session.name) entry.name = session.name;
    return entry;
  }

  function touch(id) {
    const meta = ensureMeta(id);
    meta.lastActivityAt = Date.now();
    meta.presenceUnavailable = false;
  }

  function emitStatus(id) {
    const entry = runtimeState.get(id);
    const meta = sessionMeta.get(id);
    if (!entry) return;
    entry.updatedAt = new Date().toISOString();
    meta?.handlers?.onStatusChange?.(id, publicSessionView(entry));
  }

  function clearReconnectTimer(id) {
    const timer = reconnectTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      reconnectTimers.delete(id);
    }
  }

  function startWatchdog() {
    if (watchdogTimer) return;
    watchdogTimer = setInterval(() => {
      void runWatchdog();
    }, timing.watchdogIntervalMs);
    if (typeof watchdogTimer.unref === 'function') watchdogTimer.unref();
  }

  async function runWatchdog() {
    for (const [id, entry] of runtimeState.entries()) {
      const meta = ensureMeta(id);
      if (meta.stoppedManually || meta.needsRescan) continue;
      if (entry.status !== 'connected') continue;
      const sock = sockets.get(id);
      const readyState = sock?.ws?.readyState;
      const socketDead = !sock || readyState === 2 || readyState === 3;
      if (socketDead) {
        scheduleReconnect(id, { immediate: false, reason: 'watchdog' });
        continue;
      }
      const idleMs = Date.now() - (meta.lastActivityAt || 0);
      if (idleMs >= timing.idleUnavailableMs && !meta.presenceUnavailable && sock?.sendPresenceUpdate) {
        try {
          await sock.sendPresenceUpdate('unavailable');
          meta.presenceUnavailable = true;
          entry.online = false;
          emitStatus(id);
        } catch {
          // presence opsional
        }
      }
    }
  }

  function computeReconnectDelay(id, statusCode, DisconnectReason) {
    const restartRequired = DisconnectReason?.restartRequired ?? 515;
    const connectionReplaced = DisconnectReason?.connectionReplaced ?? 440;
    if (statusCode === restartRequired) return timing.restartDelayMs;
    if (statusCode === connectionReplaced) return timing.replacedDelayMs;
    const meta = ensureMeta(id);
    const exp = Math.min(
      timing.reconnectMaxMs,
      timing.reconnectBaseMs * 2 ** Math.max(0, meta.reconnectAttempt)
    );
    const jitter = timing.reconnectJitterMs > 0 ? random() * timing.reconnectJitterMs : 0;
    return Math.min(timing.reconnectMaxMs, exp + jitter);
  }

  function scheduleReconnect(id, { statusCode, DisconnectReason, reason } = {}) {
    const meta = ensureMeta(id);
    if (meta.stoppedManually || meta.needsRescan) return;
    if (reconnectTimers.has(id) || meta.opening) return;
    const delay = computeReconnectDelay(id, statusCode, DisconnectReason);
    const entry = runtimeState.get(id);
    if (entry && entry.status !== 'qr') {
      entry.status = 'connecting';
      entry.online = false;
      if (reason === 'watchdog') {
        entry.lastError = 'Koneksi WhatsApp terputus diam-diam. Menyambung ulang...';
      }
      emitStatus(id);
    }
    const timer = setTimeout(() => {
      reconnectTimers.delete(id);
      const current = ensureMeta(id);
      if (current.stoppedManually || current.needsRescan) return;
      current.reconnectAttempt += 1;
      void openSocket(current.sessionRef, current.handlers, { reconnect: true });
    }, delay);
    if (typeof timer.unref === 'function') timer.unref();
    reconnectTimers.set(id, timer);
  }

  async function getBaileys() {
    if (!baileysModule) baileysModule = await loadBaileys();
    return baileysModule;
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
      const rt = runtimeState.get(id) || ensureRuntimeEntry(s);
      byId.set(id, {
        ...publicSessionView(rt),
        name: s.name || rt?.name || id,
        phone: rt?.phone || s.phone || '',
        status: rt?.status || s.status || 'disconnected',
      });
    }
    for (const [id, rt] of runtimeState.entries()) {
      if (!byId.has(id)) {
        byId.set(id, publicSessionView(rt));
      }
    }
    return Array.from(byId.values());
  }

  async function fillAccountInfo(id, sock) {
    const entry = runtimeState.get(id);
    if (!entry) return;
    const jid = sock.user?.id || '';
    const phone = phoneFromJid(jid);
    if (phone) entry.phone = phone;
    entry.profileName = sock.user?.name || entry.profileName || '';
    entry.online = true;
    entry.workerPort = workerPort;
    if (!entry.connectedSince) {
      const persisted = readPersistedMeta(id);
      entry.connectedSince = persisted.connectedSince || new Date().toISOString();
    }
    try {
      const pic = await sock.profilePictureUrl?.(jid, 'image');
      entry.profilePicUrl = pic || null;
    } catch {
      entry.profilePicUrl = entry.profilePicUrl || null;
    }
    writePersistedMeta(id, {
      phone: entry.phone,
      profileName: entry.profileName,
      profilePicUrl: entry.profilePicUrl,
      connectedSince: entry.connectedSince,
    });
  }

  async function handleIncomingUpsert(id, sock, upsert) {
    const meta = ensureMeta(id);
    touch(id);
    if (upsert?.type && upsert.type !== 'notify') return;
    for (const msg of upsert.messages || []) {
      if (shouldIgnoreIncomingMessage(msg)) continue;
      const text = extractIncomingText(msg.message);
      if (!text) continue;
      const phone = resolveIncomingPhone(msg);
      const payload = {
        sessionId: id,
        phone,
        remoteJid: msg.key?.remoteJid || '',
        pushName: msg.pushName || phone || 'Pelanggan WA',
        text,
        waMessageId: msg.key?.id || '',
        timestamp: msg.messageTimestamp
          ? new Date(Number(msg.messageTimestamp) * 1000).toISOString()
          : new Date().toISOString(),
      };
      try {
        await meta.handlers?.onIncomingMessage?.(payload);
      } catch {
        // jangan putuskan sesi karena gagal simpan
      }
      const delay = randBetween(timing.readDelayMinMs, timing.readDelayMaxMs);
      void sleep(delay).then(async () => {
        try {
          await sock.readMessages?.([msg.key]);
        } catch {
          // abaikan gagal tandai dibaca
        }
      });
    }
  }

  async function openSocket(session, handlers = {}, { reconnect = false } = {}) {
    const id = sanitizeSessionId(session.id);
    const entry = ensureRuntimeEntry({ ...session, id });
    const meta = ensureMeta(id);
    meta.sessionRef = { ...session, id, name: session.name || entry.name };
    meta.handlers = { ...meta.handlers, ...handlers };
    meta.opening = true;
    meta.stoppedManually = false;

    if (!reconnect) {
      entry.status = 'connecting';
      entry.lastError = null;
      entry.qrDataUrl = entry.status === 'qr' ? entry.qrDataUrl : null;
      emitStatus(id);
    } else {
      entry.status = 'connecting';
      entry.qrDataUrl = null;
      emitStatus(id);
    }

    const authPath = path.join(sessionsDir, id);
    fs.mkdirSync(authPath, { recursive: true });

    try {
      const baileys = await getBaileys();
      const makeWASocket = baileys.default || baileys.makeWASocket;
      const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;

      const { state, saveCreds } = await useMultiFileAuthState(authPath);
      let version;
      try {
        const latest = await fetchLatestBaileysVersion?.();
        version = latest?.version;
      } catch {
        version = undefined;
      }

      const previous = sockets.get(id);
      if (previous) {
        try {
          previous.end?.(undefined);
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
        markOnlineOnConnect: false,
        keepAliveIntervalMs: 30000,
        syncFullHistory: false,
      });

      sockets.set(id, sock);
      startWatchdog();
      sock.ev.on('creds.update', () => {
        touch(id);
        void saveCreds();
      });

      sock.ev.on('connection.update', async (update) => {
        const current = sockets.get(id);
        if (current !== sock) return;
        touch(id);
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
          try {
            entry.qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 1 });
            entry.status = 'qr';
            entry.online = false;
            entry.lastError = null;
            emitStatus(id);
          } catch (err) {
            entry.lastError = err?.message || 'Gagal membentuk QR';
            emitStatus(id);
          }
        }
        if (connection === 'open') {
          meta.reconnectAttempt = 0;
          meta.needsRescan = false;
          entry.status = 'connected';
          entry.qrDataUrl = null;
          entry.lastError = null;
          await fillAccountInfo(id, sock);
          try {
            await sock.sendPresenceUpdate?.('unavailable');
            meta.presenceUnavailable = true;
            entry.online = true;
          } catch {
            entry.online = true;
          }
          emitStatus(id);
        } else if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const loggedOut = statusCode === (DisconnectReason?.loggedOut ?? 401);
          const badSession = statusCode === (DisconnectReason?.badSession ?? 500);
          sockets.delete(id);
          entry.qrDataUrl = null;
          entry.online = false;
          if (meta.stoppedManually) {
            entry.status = 'disconnected';
            emitStatus(id);
            return;
          }
          if (loggedOut || badSession) {
            meta.needsRescan = true;
            entry.status = 'disconnected';
            entry.lastError = loggedOut
              ? 'Perangkat logout dari WhatsApp. Silakan scan QR ulang.'
              : 'Sesi WhatsApp rusak. Silakan scan QR ulang.';
            emitStatus(id);
            return;
          }
          entry.status = 'connecting';
          if (statusCode === (DisconnectReason?.connectionReplaced ?? 440)) {
            entry.lastError = 'Sesi dipakai di koneksi lain. Menunggu sebelum menyambung ulang.';
          } else if (statusCode !== (DisconnectReason?.restartRequired ?? 515)) {
            entry.lastError = 'Koneksi WhatsApp terputus. Menyambung ulang...';
          } else {
            entry.lastError = null;
          }
          emitStatus(id);
          scheduleReconnect(id, { statusCode, DisconnectReason });
        }
      });

      sock.ev.on('messages.upsert', (upsert) => {
        void handleIncomingUpsert(id, sock, upsert);
      });

      meta.opening = false;
      return publicSessionView(entry);
    } catch (err) {
      meta.opening = false;
      entry.status = 'disconnected';
      entry.online = false;
      entry.lastError = err?.message || 'Gagal memulai koneksi Baileys';
      emitStatus(id);
      if (!meta.stoppedManually && !meta.needsRescan && credsExist(id)) {
        scheduleReconnect(id, { reason: 'start-failed' });
      }
      return publicSessionView(entry);
    }
  }

  async function startSession(session, handlers = {}) {
    const id = sanitizeSessionId(session.id);
    const entry = ensureRuntimeEntry({ ...session, id });
    const meta = ensureMeta(id);
    meta.handlers = { ...meta.handlers, ...handlers };
    meta.sessionRef = { ...session, id, name: session.name || entry.name };

    if (startLocks.has(id)) {
      return startLocks.get(id);
    }

    const live = sockets.get(id);
    if (live && ['connecting', 'qr', 'connected'].includes(entry.status) && !meta.needsRescan) {
      return publicSessionView(entry);
    }
    if (reconnectTimers.has(id) && ['connecting', 'qr'].includes(entry.status)) {
      return publicSessionView(entry);
    }

    const run = (async () => {
      if (meta.needsRescan) {
        archiveSessionFolder(id);
        meta.needsRescan = false;
        entry.connectedSince = null;
        entry.profilePicUrl = null;
        entry.profileName = '';
      }
      meta.stoppedManually = false;
      clearReconnectTimer(id);
      return openSocket(session, handlers, { reconnect: false });
    })();

    startLocks.set(id, run);
    try {
      return await run;
    } finally {
      startLocks.delete(id);
    }
  }

  async function restoreSessions(storeSessions = [], handlers = {}) {
    const restored = [];
    for (const session of storeSessions) {
      const id = sanitizeSessionId(session.id);
      if (!credsExist(id)) continue;
      restored.push(await startSession(session, handlers));
    }
    return restored;
  }

  async function disconnectSession(sessionId, { removeAuth = false } = {}) {
    const id = sanitizeSessionId(sessionId);
    const meta = ensureMeta(id);
    meta.stoppedManually = true;
    meta.needsRescan = false;
    clearReconnectTimer(id);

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
      entry.online = false;
      entry.updatedAt = new Date().toISOString();
    }

    if (removeAuth) {
      archiveSessionFolder(id);
      runtimeState.delete(id);
      sessionMeta.delete(id);
    }

    return entry ? publicSessionView(entry) : { id, status: 'disconnected', qrDataUrl: null, workerPort };
  }

  async function sendTextMessage(sessionId, phone, text) {
    const id = sanitizeSessionId(sessionId);
    const previous = sendQueues.get(id) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    sendQueues.set(
      id,
      previous.then(() => current).catch(() => current)
    );
    await previous.catch(() => {});

    try {
      const sock = sockets.get(id);
      const entry = runtimeState.get(id);
      const meta = ensureMeta(id);
      if (!sock || entry?.status !== 'connected') {
        return { deliveredViaBaileys: false, reason: 'session-not-connected' };
      }
      const digits = String(phone || '').replace(/\D/g, '');
      if (!digits) {
        return { deliveredViaBaileys: false, reason: 'invalid-phone' };
      }
      const jid = `${digits}@s.whatsapp.net`;
      const body = String(text || '').trim();
      if (!body) {
        return { deliveredViaBaileys: false, reason: 'empty-text' };
      }

      const sinceLast = Date.now() - (meta.lastSendAt || 0);
      const gap = randBetween(timing.sendGapMinMs, timing.sendGapMaxMs);
      if (meta.lastSendAt && sinceLast < gap) {
        await sleep(gap - sinceLast);
      } else if (!meta.lastSendAt && timing.sendGapMinMs > 0) {
        await sleep(randBetween(Math.min(400, timing.sendGapMinMs), Math.min(900, timing.sendGapMaxMs || 900)));
      }

      const retryDelays = timing.retryDelaysMs || [2000, 5000, 10000];
      let lastError = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const liveSock = sockets.get(id);
          if (!liveSock || runtimeState.get(id)?.status !== 'connected') {
            return { deliveredViaBaileys: false, reason: 'session-not-connected' };
          }
          try {
            await liveSock.sendPresenceUpdate?.(jid, 'composing');
          } catch {
            // presence opsional
          }
          await liveSock.sendMessage(jid, { text: body });
          try {
            await liveSock.sendPresenceUpdate?.(jid, 'paused');
          } catch {
            // presence opsional
          }
          meta.lastSendAt = Date.now();
          touch(id);
          return { deliveredViaBaileys: true, jid };
        } catch (err) {
          lastError = err;
          if (attempt < 2) {
            await sleep(retryDelays[attempt] || retryDelays[retryDelays.length - 1] || 2000);
          }
        }
      }
      return {
        deliveredViaBaileys: false,
        reason: lastError?.message || 'send-failed',
      };
    } finally {
      release();
    }
  }

  async function shutdown() {
    if (watchdogTimer) {
      clearInterval(watchdogTimer);
      watchdogTimer = null;
    }
    for (const id of reconnectTimers.keys()) {
      clearReconnectTimer(id);
    }
    for (const [id, sock] of sockets.entries()) {
      try {
        sock.end?.(undefined);
      } catch {
        // ignore
      }
      sockets.delete(id);
    }
  }

  return {
    sanitizeSessionId,
    syncFromStoreSessions,
    listSessions,
    startSession,
    restoreSessions,
    disconnectSession,
    sendTextMessage,
    shutdown,
    credsExist,
  };
}
