import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import pino from 'pino';
import {
  bareJid,
  collectLidPnMappings,
  isLidJid,
  phoneFromJid as historyPhoneFromJid,
  resolveMessageIdentity,
  shouldIgnoreChatJid,
  timestampToIso,
  toE164,
} from './wa-history.mjs';

const FULL_HISTORY_DAYS = 30;
const FULL_HISTORY_REQUEST_VERSION = 2;
const PEER_DATA_OPERATION_REQUEST_MESSAGE = 16;
const FULL_HISTORY_SYNC_ON_DEMAND = 6;
// Samakan dengan HistorySyncConfig pairing Baileys 6.7.24, plus jendela 30 hari.
const FULL_HISTORY_SYNC_CONFIG = {
  fullSyncDaysLimit: FULL_HISTORY_DAYS,
  recentSyncDaysLimit: FULL_HISTORY_DAYS,
  storageQuotaMb: 10240,
  inlineInitialPayloadInE2EeMsg: true,
  supportCallLogHistory: false,
  supportBotUserAgentChatHistory: true,
  supportCagReactionsAndPolls: true,
  supportBizHostedMsg: true,
  supportRecentSyncChunkMessageCountTuning: true,
  supportHostedGroupMsg: true,
  supportFbidBotChatHistory: true,
  supportMessageAssociation: true,
};

function normalizeOwnJid(jid) {
  const raw = String(jid || '').trim();
  const at = raw.indexOf('@');
  if (at <= 0) return '';
  const user = raw.slice(0, at).split(':')[0].split('_')[0];
  let server = raw.slice(at + 1);
  if (!user || !server || server.includes('@')) return '';
  if (server === 'c.us') server = 's.whatsapp.net';
  return `${user}@${server}`;
}

function sanitizeHistoryErrorMessage(raw) {
  let text = String(raw || 'unknown-error');
  text = text.replace(/\b[\w.+-]+@(?:s\.whatsapp\.net|lid|g\.us|hosted|c\.us)\b/gi, '[jid]');
  text = text.replace(/\+?\d[\d\s().-]{7,}\d/g, '[number]');
  text = text.replace(/\b(?:bearer|token|secret|password|authorization)\b[=:]?\s*\S+/gi, '[redacted]');
  text = text.replace(/[A-Za-z]:\\[^\s]+/g, '[path]');
  text = text.replace(/\/(?:opt|home|Users|var|tmp)\/[^\s]+/g, '[path]');
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length > 180) text = `${text.slice(0, 180)}...`;
  return text || 'unknown-error';
}

function describeSafeError(err) {
  const name = String(err?.name || err?.constructor?.name || 'Error').replace(/[^\w.-]/g, '') || 'Error';
  const rawCode = err?.output?.statusCode ?? err?.statusCode ?? err?.data;
  const statusCode = Number.isFinite(Number(rawCode)) ? Number(rawCode) : '';
  return {
    name,
    statusCode,
    message: sanitizeHistoryErrorMessage(err?.message || err),
  };
}

export function parseDisconnectCode(value) {
  if (value === null || value === undefined || value === '') return null;
  const code = Number(value);
  return Number.isFinite(code) ? code : null;
}

export function describeDisconnectReason(statusCode, { needsRescan = false, qrExpired = false, startFailed = false } = {}) {
  if (qrExpired) return 'Kode QR kedaluwarsa. Buka QR baru untuk menyambungkan.';
  if (startFailed) return 'Gagal memulai koneksi WhatsApp. Mencoba lagi...';
  const code = parseDisconnectCode(statusCode);
  if (needsRescan && code === 401) return 'Perangkat logout dari WhatsApp. Silakan scan QR ulang.';
  if (needsRescan && code === 500) return 'Sesi WhatsApp rusak. Silakan scan QR ulang.';
  if (needsRescan) return 'Sesi WhatsApp perlu dipindai ulang. Silakan scan QR.';
  switch (code) {
    case 401:
      return 'Perangkat logout dari WhatsApp. Silakan scan QR ulang.';
    case 403:
      return 'WhatsApp menolak koneksi. Periksa akun lalu coba lagi.';
    case 408:
      return 'Koneksi WhatsApp habis waktu. Menyambung ulang...';
    case 411:
      return 'Akun belum memakai WhatsApp multi-perangkat.';
    case 428:
      return 'Koneksi WhatsApp terputus. Menyambung ulang...';
    case 440:
      return 'Sesi dipakai di koneksi lain. Menunggu sebelum menyambung ulang.';
    case 500:
      return 'Sesi WhatsApp bermasalah. Mencoba menyambung ulang...';
    case 503:
      return 'Layanan WhatsApp sedang tidak tersedia. Menyambung ulang...';
    case 515:
      return 'WhatsApp meminta sambungan ulang.';
    default:
      return 'Koneksi WhatsApp terputus. Menyambung ulang...';
  }
}

function readFullHistoryAttempt(persisted, syncStatus) {
  return {
    version: Number(persisted?.fullHistoryRequestVersion || syncStatus?.fullHistoryRequestVersion || 0),
    requestedAt: persisted?.fullHistoryRequestedAt || syncStatus?.fullHistoryRequestedAt || '',
    status: persisted?.fullHistoryRequestStatus || syncStatus?.fullHistoryRequestStatus || '',
  };
}

function shouldRetryFailedFullHistory(attempt) {
  return Boolean(
    attempt.requestedAt &&
      attempt.status === 'error' &&
      attempt.version < FULL_HISTORY_REQUEST_VERSION
  );
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_SESSIONS_DIR = path.join(__dirname, 'sessions');
const WORKER_PORT = 3894;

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

export function phoneFromJid(jid) {
  return historyPhoneFromJid(jid);
}

export function resolveIncomingPhone(msg) {
  return resolveMessageIdentity(msg).phone || phoneFromJid(msg?.key?.remoteJid || '');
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
  const remoteJid = String(msg.key.remoteJid || '');
  if (shouldIgnoreChatJid(remoteJid)) return true;
  if (msg.message?.protocolMessage || msg.message?.reactionMessage) return true;
  return false;
}

/** Status soket yang sebenarnya. Baileys memakai isOpen/isConnecting, bukan readyState. */
export function socketState(sock) {
  if (!sock) return 'closed';
  const ws = sock.ws;
  if (!ws) return 'open';
  if (typeof ws.isOpen === 'boolean') {
    if (ws.isOpen) return 'open';
    return ws.isConnecting ? 'connecting' : 'closed';
  }
  if (ws.readyState === 0) return 'connecting';
  if (ws.readyState === 2 || ws.readyState === 3) return 'closed';
  return 'open';
}

/** Peta status WebMessageInfo WhatsApp ke status pesan aplikasi. */
export function deliveryStatusFromWa(status) {
  if (status === null || status === undefined || status === '') return '';
  const code = Number(status);
  if (code === 0) return 'failed';
  if (code === 2) return 'sent';
  if (code === 3) return 'delivered';
  if (code === 4 || code === 5) return 'read';
  return '';
}

function jidKind(jid) {
  const value = String(jid || '');
  if (value.endsWith('@s.whatsapp.net')) return 'pn';
  if (value.endsWith('@lid')) return 'lid';
  return 'other';
}

/** Info error kirim tanpa JID, nomor, secret, atau isi pesan. */
export function describeSendError(err, body = '') {
  const info = describeSafeError(err);
  let message = info.message;
  if (body && message.includes(body)) message = message.split(body).join('[text]');
  const frames = String(err?.stack || '')
    .split('\n')
    .filter((line) => /^\s+at /.test(line));
  const frame = frames.find((line) => /baileys|libsignal|wa-manager/i.test(line)) || frames[0] || '';
  const source = frame.match(/([\w.-]+\.[cm]?js):(\d+)/);
  return {
    name: info.name,
    code: info.statusCode === '' ? 'none' : info.statusCode,
    serverCode: Number.isFinite(Number(err?.data)) ? Number(err.data) : 'none',
    message,
    source: source ? `${source[1]}:${source[2]}` : 'unknown',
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
    badSessionRetryLimit: 3,
    historyRecoverDelayMs: 2500,
    historyStableDelayMs: 3000,
    historyChatGapMs: 1600,
    historyFetchCount: 50,
    historyConversationFetchLimit: 80,
    historyContactFetchLimit: 20,
    ackTimeoutMs: 8000,
    ...(options.timing || {}),
  };

  function logCounts(event, fields) {
    const parts = Object.entries(fields).map(([key, value]) => `${key}=${String(value).replace(/\s+/g, '_')}`);
    console.log(`[urus-chat] ${event} ${parts.join(' ')}`);
  }

  function logConnection(id, event, fields = {}) {
    const safe = {};
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined || value === null || value === '') continue;
      const text = String(value).replace(/\s+/g, '_');
      if (/qr|secret|token|password|creds/i.test(key)) continue;
      safe[key] = text.slice(0, 180);
    }
    const parts = Object.entries(safe).map(([key, value]) => `${key}=${value}`);
    console.log(`[urus-chat] ${new Date().toISOString()} connection session=${id} event=${event} ${parts.join(' ')}`.trim());
  }

  function selectHistoryFetchTargets(chats, { onlyEmpty = false } = {}) {
    const list = Array.isArray(chats) ? chats : [];
    const conversations = list
      .filter((chat) => chat.kind !== 'contact' && chat.conversationId)
      .filter((chat) => !onlyEmpty || (chat.messageCount || 0) === 0)
      .sort((a, b) => {
        const emptyDelta = Number((a.messageCount || 0) === 0) - Number((b.messageCount || 0) === 0);
        if (emptyDelta !== 0) return -emptyDelta;
        return (a.oldestTimestampMs || 0) - (b.oldestTimestampMs || 0);
      })
      .slice(0, timing.historyConversationFetchLimit);
    const contacts = list
      .filter((chat) => chat.kind === 'contact' || !chat.conversationId)
      .slice(0, timing.historyContactFetchLimit);
    return { conversations, contacts, targets: [...conversations, ...contacts] };
  }

  const sockets = new Map();
  const runtimeState = new Map();
  const sessionMeta = new Map();
  const startLocks = new Map();
  const sendQueues = new Map();
  const reconnectTimers = new Map();
  let watchdogTimer = null;
  const ackWaiters = new Map();
  let baileysModule = null;
  let shuttingDown = false;
  // Naik setiap folder sesi diarsipkan, agar socket lama tidak menulis ulang kredensial basi.
  const authGenerations = new Map();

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
        badSessionAttempts: 0,
        lastActivityAt: Date.now(),
        lastSendAt: 0,
        presenceUnavailable: false,
        handlers: {},
        sessionRef: { id },
        opening: false,
        awaitingQr: false,
        hydrated: false,
        freshQrBudget: 0,
      });
    }
    const meta = sessionMeta.get(id);
    if (!meta.hydrated) {
      const sidecar = readSidecar(id);
      meta.stoppedManually = Boolean(sidecar.stoppedManually);
      meta.needsRescan = Boolean(sidecar.needsRescan);
      meta.badSessionAttempts = Number(sidecar.badSessionAttempts || 0);
      meta.awaitingQr = Boolean(sidecar.awaitingQr);
      meta.hydrated = true;
    }
    return meta;
  }

  function metaPathFor(id) {
    return path.join(sessionsDir, id, 'urus-meta.json');
  }

  function sidecarPathFor(id) {
    return path.join(sessionsDir, `${id}.urus-state.json`);
  }

  function readSidecar(id) {
    try {
      const raw = fs.readFileSync(sidecarPathFor(id), 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeSidecar(id, patch) {
    try {
      fs.mkdirSync(sessionsDir, { recursive: true });
      const next = { ...readSidecar(id), ...patch, updatedAt: new Date().toISOString() };
      const tmp = `${sidecarPathFor(id)}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
      try {
        fs.renameSync(tmp, sidecarPathFor(id));
      } catch {
        fs.rmSync(sidecarPathFor(id), { force: true });
        fs.renameSync(tmp, sidecarPathFor(id));
      }
    } catch {
      // sidecar pelengkap; jangan gagalkan sesi
    }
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
      authGenerations.set(id, (authGenerations.get(id) || 0) + 1);
      logConnection(id, 'archive', { kept: 1 });
      return archived;
    } catch {
      return null;
    }
  }

  // Jangan memakai creds.registered: pada pairing QR nilainya tetap false walau sesi valid.
  function needsFreshQr(id) {
    const meta = ensureMeta(id);
    const sidecar = readSidecar(id);
    return Boolean(
      meta.needsRescan ||
        meta.awaitingQr ||
        sidecar.needsRescan ||
        sidecar.awaitingQr ||
        sidecar.pairingIncomplete
    );
  }

  function discardInvalidAuth(id) {
    const meta = ensureMeta(id);
    const entry = runtimeState.get(id);
    if (credsExist(id)) archiveSessionFolder(id);
    meta.needsRescan = false;
    meta.badSessionAttempts = 0;
    if (entry) {
      entry.connectedSince = null;
    }
    writeSidecar(id, { pairingIncomplete: false, badSessionAttempts: 0, connectedSince: null });
  }

  function scheduleFreshQr(id) {
    clearReconnectTimer(id);
    const timer = setTimeout(() => {
      reconnectTimers.delete(id);
      const current = ensureMeta(id);
      if (shuttingDown || current.stoppedManually) return;
      void openSocket(current.sessionRef, current.handlers, { reconnect: true });
    }, timing.restartDelayMs);
    if (typeof timer.unref === 'function') timer.unref();
    reconnectTimers.set(id, timer);
  }

  function persistAccountSnapshot(id, entry) {
    if (!entry) return;
    writeSidecar(id, {
      phone: entry.phone || '',
      profileName: entry.profileName || '',
      profilePicUrl: entry.profilePicUrl || null,
      connectedSince: entry.connectedSince || null,
    });
    writePersistedMeta(id, {
      phone: entry.phone,
      profileName: entry.profileName,
      profilePicUrl: entry.profilePicUrl,
      connectedSince: entry.connectedSince,
    });
  }

  function recordDisconnect(id, { statusCode = null, reason, needsRescan = false, event = 'close' } = {}) {
    const entry = runtimeState.get(id);
    const meta = ensureMeta(id);
    const at = new Date().toISOString();
    const code = parseDisconnectCode(statusCode);
    const text = reason || describeDisconnectReason(code, { needsRescan });
    if (entry) {
      entry.lastError = text;
      entry.lastDisconnectAt = at;
      entry.lastDisconnectCode = code;
      entry.needsRescan = Boolean(needsRescan);
    }
    meta.needsRescan = Boolean(needsRescan);
    writeSidecar(id, {
      stoppedManually: Boolean(meta.stoppedManually),
      needsRescan: Boolean(needsRescan),
      badSessionAttempts: meta.badSessionAttempts || 0,
      lastError: text,
      lastDisconnect: {
        at,
        statusCode: code,
        reason: text,
        needsRescan: Boolean(needsRescan),
      },
      phone: entry?.phone || '',
      profileName: entry?.profileName || '',
      profilePicUrl: entry?.profilePicUrl || null,
      connectedSince: entry?.connectedSince || null,
    });
    logConnection(id, event, {
      code: code === null ? 'none' : code,
      needsRescan: needsRescan ? 1 : 0,
      reason: text,
    });
  }

  function hasRecordedLastDisconnect(id) {
    const entry = runtimeState.get(id);
    if (entry?.lastDisconnectAt) return true;
    const last = readSidecar(id).lastDisconnect;
    return Boolean(last && typeof last === 'object' && (last.at || last.reason));
  }

  function readLastDisconnectRecord(id) {
    const sidecar = readSidecar(id);
    const last = sidecar.lastDisconnect && typeof sidecar.lastDisconnect === 'object' ? sidecar.lastDisconnect : {};
    return {
      sidecar,
      last,
      reason: last.reason || sidecar.lastError || null,
      at: last.at || null,
      statusCode: parseDisconnectCode(last.statusCode),
      needsRescan: Boolean(sidecar.needsRescan) || Boolean(last.needsRescan),
    };
  }

  function preserveLastDisconnect(id, entry) {
    if (!entry || entry.status === 'connected') return;
    const recorded = readLastDisconnectRecord(id);
    if (!entry.lastError) entry.lastError = recorded.reason;
    if (!entry.lastDisconnectAt) entry.lastDisconnectAt = recorded.at;
    if (entry.lastDisconnectCode == null) entry.lastDisconnectCode = recorded.statusCode;
  }

  function publicSessionView(entry) {
    let status = entry.status || 'disconnected';
    const liveState = socketState(sockets.get(entry.id));
    // Jangan pernah melaporkan "Terhubung" bila soket sebenarnya tidak terbuka.
    if (status === 'connected' && liveState !== 'open') status = 'connecting';
    const connected = status === 'connected';
    let lastError = entry.lastError || null;
    let lastDisconnectAt = entry.lastDisconnectAt || null;
    let lastDisconnectCode = parseDisconnectCode(entry.lastDisconnectCode);
    let needsRescan = Boolean(entry.needsRescan);

    if (!connected && entry.id) {
      const recorded = readLastDisconnectRecord(entry.id);
      lastError = lastError || recorded.reason;
      lastDisconnectAt = lastDisconnectAt || recorded.at;
      if (lastDisconnectCode == null) lastDisconnectCode = recorded.statusCode;
      needsRescan = needsRescan || recorded.needsRescan;
    }

    return {
      id: entry.id,
      name: entry.name,
      phone: entry.phone || '',
      status,
      qrDataUrl: entry.qrDataUrl || null,
      lastError,
      lastDisconnectAt,
      lastDisconnectCode,
      needsRescan,
      updatedAt: entry.updatedAt,
      profileName: entry.profileName || '',
      profilePicUrl: entry.profilePicUrl || null,
      connectedSince: entry.connectedSince || null,
      online: connected,
      workerPort: entry.workerPort || WORKER_PORT,
    };
  }

  function markAwaitingQr(id) {
    const meta = ensureMeta(id);
    meta.awaitingQr = true;
    writeSidecar(id, { awaitingQr: true });
  }

  function finishQrPairingClose(id, { statusCode = null, timedOut = false, event = 'qr-expired' } = {}) {
    const entry = runtimeState.get(id);
    if (entry) {
      entry.status = 'disconnected';
      entry.qrDataUrl = null;
      entry.online = false;
    }
    if (hasRecordedLastDisconnect(id)) {
      const sidecar = readSidecar(id);
      const last = sidecar.lastDisconnect && typeof sidecar.lastDisconnect === 'object' ? sidecar.lastDisconnect : {};
      if (entry) {
        entry.lastError = entry.lastError || last.reason || sidecar.lastError || null;
        entry.lastDisconnectAt = entry.lastDisconnectAt || last.at || null;
        if (entry.lastDisconnectCode == null) {
          entry.lastDisconnectCode = parseDisconnectCode(last.statusCode);
        }
      }
      markAwaitingQr(id);
      logConnection(id, event, {
        preserved: 1,
        code: parseDisconnectCode(statusCode) ?? 'none',
      });
      return;
    }
    if (timedOut) {
      recordDisconnect(id, {
        statusCode: parseDisconnectCode(statusCode) ?? 408,
        reason: describeDisconnectReason(statusCode, { qrExpired: true }),
        needsRescan: false,
        event: 'qr-expired',
      });
    } else {
      recordDisconnect(id, {
        statusCode,
        reason: describeDisconnectReason(statusCode),
        needsRescan: false,
        event,
      });
    }
    markAwaitingQr(id);
  }

  function ensureRuntimeEntry(session) {
    const id = sanitizeSessionId(session.id);
    if (!runtimeState.has(id)) {
      const persisted = readPersistedMeta(id);
      const sidecar = readSidecar(id);
      const last = sidecar.lastDisconnect && typeof sidecar.lastDisconnect === 'object' ? sidecar.lastDisconnect : {};
      runtimeState.set(id, {
        id,
        name: session.name || id,
        phone: session.phone || sidecar.phone || persisted.phone || '',
        status: session.status || 'disconnected',
        qrDataUrl: null,
        lastError: last.reason || sidecar.lastError || null,
        lastDisconnectAt: last.at || null,
        lastDisconnectCode: parseDisconnectCode(last.statusCode),
        needsRescan: Boolean(sidecar.needsRescan),
        updatedAt: new Date().toISOString(),
        profileName: sidecar.profileName || persisted.profileName || '',
        profilePicUrl: sidecar.profilePicUrl || persisted.profilePicUrl || null,
        connectedSince: sidecar.connectedSince || persisted.connectedSince || null,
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
      const sock = sockets.get(id);
      const socketDead = socketState(sock) === 'closed';
      const waitingQr = entry.status === 'qr';
      if (waitingQr) {
        if (socketDead && !meta.opening && !reconnectTimers.has(id)) {
          finishQrPairingClose(id, { statusCode: 408, timedOut: true, event: 'qr-expired' });
          emitStatus(id);
        }
        continue;
      }
      if (entry.status === 'connected') {
        if (socketDead) {
          scheduleReconnect(id, { immediate: false, reason: 'watchdog' });
          continue;
        }
        const idleMs = Date.now() - (meta.lastActivityAt || 0);
        if (idleMs >= timing.idleUnavailableMs && !meta.presenceUnavailable && sock?.sendPresenceUpdate) {
          try {
            await sock.sendPresenceUpdate('unavailable');
            meta.presenceUnavailable = true;
          } catch {
            // presence opsional
          }
        }
        continue;
      }
      if (
        (entry.status === 'disconnected' || entry.status === 'connecting') &&
        socketDead &&
        !meta.opening &&
        !reconnectTimers.has(id) &&
        !meta.awaitingQr &&
        credsExist(id)
      ) {
        logConnection(id, 'watchdog-recover', { status: entry.status });
        scheduleReconnect(id, { reason: 'watchdog' });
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
    if (shuttingDown || meta.stoppedManually || meta.needsRescan || meta.awaitingQr) return;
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
        status: rt ? publicSessionView(rt).status : s.status || 'disconnected',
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
    const previousPhone = entry.phone || '';
    if (phone && previousPhone && phone !== previousPhone) {
      entry.profileName = '';
      entry.profilePicUrl = null;
      entry.connectedSince = null;
    }
    if (phone) entry.phone = phone;
    entry.profileName = sock.user?.name || entry.profileName || '';
    entry.online = true;
    entry.workerPort = workerPort;
    if (!entry.connectedSince) {
      const persisted = readPersistedMeta(id);
      const sidecar = readSidecar(id);
      entry.connectedSince = sidecar.connectedSince || persisted.connectedSince || new Date().toISOString();
    }
    try {
      const pic = await sock.profilePictureUrl?.(jid, 'image');
      if (pic) entry.profilePicUrl = pic;
    } catch {
      entry.profilePicUrl = entry.profilePicUrl || null;
    }
    persistAccountSnapshot(id, entry);
  }

  function ownIdentityOf(sock) {
    const me = { ...(sock?.authState?.creds?.me || {}), ...(sock?.user || {}) };
    const pn = toE164(bareJid(me.id));
    const lid = bareJid(me.lid);
    return { pns: new Set(pn ? [pn] : []), lids: new Set(lid ? [lid] : []), pn: bareJid(me.id), lid };
  }

  async function reportOwnIdentity(id, sock) {
    const { pn, lid } = ownIdentityOf(sock);
    if (!pn) return;
    try {
      await ensureMeta(id).handlers?.onOwnIdentity?.({ sessionId: id, pn, lid });
    } catch {
      logCounts('sync-error', { event: 'own-identity', count: 1 });
    }
  }

  /** Tanyakan pemetaan LID->nomor yang sudah dimiliki akun ini (penyimpanan lokal Baileys). */
  async function lookupPhoneForLid(sock, lid) {
    try {
      return toE164(bareJid(await sock?.signalRepository?.lidMapping?.getPNForLID?.(lid)));
    } catch {
      return '';
    }
  }

  async function resolveUnknownLids(id, sock) {
    const handlers = ensureMeta(id).handlers;
    if (!sock?.signalRepository?.lidMapping || !handlers?.listUnresolvedLids) return;
    try {
      let resolved = 0;
      for (const lid of (await handlers.listUnresolvedLids()) || []) {
        const phone = await lookupPhoneForLid(sock, lid);
        if (!phone) continue;
        resolved += (await handlers.onLidResolved?.({ sessionId: id, lid, jid: `${phone.slice(1)}@s.whatsapp.net` })) || 0;
      }
      if (resolved) logCounts('lid-resolved', { contacts: resolved });
    } catch {
      logCounts('sync-error', { event: 'lid-resolve', count: 1 });
    }
  }

  function buildMessagePayload(id, msg, extra = {}) {
    const identity = resolveMessageIdentity(msg, {}, ownIdentityOf(sockets.get(id)));
    const text = extractIncomingText(msg.message);
    return {
      sessionId: id,
      phone: identity.phone,
      lid: identity.lid,
      waJid: identity.waJid,
      remoteJid: msg.key?.remoteJid || '',
      // Pada pesan sendiri pushName adalah nama pemilik, bukan nama pelanggan.
      pushName: (!msg.key?.fromMe && msg.pushName) || identity.phone || '',
      text,
      waMessageId: msg.key?.id || '',
      timestamp: timestampToIso(msg.messageTimestamp),
      fromMe: Boolean(msg.key?.fromMe),
      ...extra,
    };
  }

  async function handleIncomingUpsert(id, sock, upsert) {
    const meta = ensureMeta(id);
    touch(id);
    const upsertType = upsert?.type || 'notify';
    if (upsertType !== 'notify' && upsertType !== 'append') return;
    logCounts('incoming-event', { messages: (upsert.messages || []).length, append: upsertType === 'append' ? 1 : 0 });
    for (const msg of upsert.messages || []) {
      if (shouldIgnoreIncomingMessage(msg)) continue;
      const text = extractIncomingText(msg.message);
      if (!text) continue;
      const timestamp = timestampToIso(msg.messageTimestamp);
      const recent = Date.now() - Date.parse(timestamp) <= 120000;
      const fromHistory = upsertType === 'append' && !recent;
      const payload = buildMessagePayload(id, msg, {
        fromHistory,
        source: upsertType,
        timestamp,
      });
      if (payload.lid && !payload.phone) {
        const phone = await lookupPhoneForLid(sock, payload.lid);
        if (phone && !ownIdentityOf(sock).pns.has(phone)) {
          payload.phone = phone;
          payload.waJid = `${phone.slice(1)}@s.whatsapp.net`;
        }
      }
      try {
        await meta.handlers?.onIncomingMessage?.(payload);
      } catch {
        logCounts('sync-error', { event: 'incoming', count: 1 });
      }
      if (!fromHistory && !msg.key?.fromMe) {
        const delay = randBetween(timing.readDelayMinMs, timing.readDelayMaxMs);
        void sleep(delay).then(async () => {
          try {
            await sock.readMessages?.([msg.key]);
          } catch {
            // abaikan gagal tandai dibaca
          }
        });
      }
      if (!fromHistory) {
        void fetchHistoryForFirstNaturalMessage(id, sock, payload);
      }
    }
  }

  async function handleHistorySet(id, history) {
    const meta = ensureMeta(id);
    touch(id);
    const chats = history?.chats || [];
    const contacts = history?.contacts || [];
    const messages = history?.messages || [];
    const lidPnMappings = collectLidPnMappings(history || {});
    logCounts('history-event', {
      chats: chats.length,
      contacts: contacts.length,
      messages: messages.length,
      mappings: lidPnMappings.length,
    });
    try {
      await meta.handlers?.onHistorySync?.({
        sessionId: id,
        chats,
        contacts,
        messages,
        lidPnMappings,
        phoneNumberToLidMappings: history?.phoneNumberToLidMappings || [],
        isLatest: history?.isLatest,
        syncType: history?.syncType,
        extractText: extractIncomingText,
      });
    } catch {
      logCounts('sync-error', { event: 'history', count: 1 });
    }
    await resolveUnknownLids(id, sockets.get(id));
  }

  async function handleChats(id, chats, kind) {
    const meta = ensureMeta(id);
    try {
      await meta.handlers?.onChats?.({ sessionId: id, chats: chats || [], kind });
    } catch {
      logCounts('sync-error', { event: 'chats', count: 1 });
    }
    await resolveUnknownLids(id, sockets.get(id));
    void fetchMissingHistory(id);
  }

  async function handleContacts(id, contacts, kind) {
    const meta = ensureMeta(id);
    try {
      await meta.handlers?.onContacts?.({ sessionId: id, contacts: contacts || [], kind });
    } catch {
      logCounts('sync-error', { event: 'contacts', count: 1 });
    }
    await resolveUnknownLids(id, sockets.get(id));
    void fetchMissingHistory(id);
  }

  async function fetchOneChatHistory(id, sock, chat) {
    if (!chat?.remoteJid || shouldIgnoreChatJid(chat.remoteJid)) return false;
    if (typeof sock?.fetchMessageHistory !== 'function') return false;
    const meta = ensureMeta(id);
    if (!meta.historyRequested) meta.historyRequested = new Set();
    if (meta.historyRequested.has(chat.remoteJid)) return false;
    meta.historyRequested.add(chat.remoteJid);
    try {
      await sock.fetchMessageHistory(
        timing.historyFetchCount,
        {
          remoteJid: chat.remoteJid,
          id: chat.oldestMessageId || '0',
          fromMe: Boolean(chat.oldestFromMe),
        },
        chat.oldestTimestampMs || Date.now()
      );
      return true;
    } catch {
      meta.historyRequested.delete(chat.remoteJid);
      logCounts('sync-error', { event: 'fetch-history', count: 1 });
      return false;
    }
  }

  async function fetchHistoryForFirstNaturalMessage(id, sock, payload) {
    const remoteJid = String(payload?.waJid || payload?.remoteJid || '');
    if (!remoteJid || shouldIgnoreChatJid(remoteJid) || shouldIgnoreChatJid(payload?.remoteJid)) return;
    const meta = ensureMeta(id);
    const persisted = readPersistedMeta(id);
    const requested = new Set(Array.isArray(persisted.incomingHistoryRequested) ? persisted.incomingHistoryRequested : []);
    if (requested.has(remoteJid) || requested.has(payload?.remoteJid)) return;
    const chats = (await meta.handlers?.listHistoryChats?.(id)) || [];
    const chat =
      chats.find((item) => item.remoteJid === remoteJid || item.remoteJid === payload?.remoteJid) || {
        remoteJid,
        oldestMessageId: payload?.waMessageId || '',
        oldestFromMe: Boolean(payload?.fromMe),
        oldestTimestampMs: Date.parse(payload?.timestamp || '') || Date.now(),
        messageCount: 1,
      };
    if ((chat.messageCount || 0) > 1) return;
    requested.add(remoteJid);
    if (payload?.remoteJid) requested.add(payload.remoteJid);
    writePersistedMeta(id, { incomingHistoryRequested: [...requested] });
    logCounts('incoming-history-fetch', { chats: 1 });
    await fetchOneChatHistory(id, sock, chat);
  }

  function canSendRawPeer(sock) {
    return Boolean(
      (sock?.user?.id || sock?.authState?.creds?.me?.id) &&
        typeof sock?.createParticipantNodes === 'function' &&
        typeof sock?.sendNode === 'function'
    );
  }

  async function sendOwnPhoneFullHistoryRequest(sock, pdoMessage) {
    if (!canSendRawPeer(sock)) {
      if (typeof sock?.sendPeerDataOperationMessage !== 'function') {
        throw new Error('Peer data operation unavailable');
      }
      return sock.sendPeerDataOperationMessage(pdoMessage);
    }

    const baileys = await getBaileys();
    const meId = sock.user?.id || sock.authState?.creds?.me?.id || '';
    const destination = normalizeOwnJid(meId);
    if (!destination) {
      const err = new Error('Not authenticated');
      err.statusCode = 401;
      throw err;
    }
    const protocolMessage = {
      protocolMessage: {
        peerDataOperationRequestMessage: pdoMessage,
        type:
          baileys?.proto?.Message?.ProtocolMessage?.Type?.PEER_DATA_OPERATION_REQUEST_MESSAGE ??
          PEER_DATA_OPERATION_REQUEST_MESSAGE,
      },
    };
    if (typeof sock.assertSessions === 'function') {
      await sock.assertSessions([destination], false);
    }
    // Baileys 6.7.24 membungkus PDO peer dalam deviceSentMessage. HP utama mengharapkan protocolMessage mentah.
    const encrypted = await sock.createParticipantNodes([destination], protocolMessage);
    const encNode = encrypted?.nodes?.[0]?.content?.[0];
    if (!encNode) {
      throw new Error('Peer encrypt produced no ciphertext');
    }
    const msgId =
      typeof baileys?.generateMessageIDV2 === 'function'
        ? baileys.generateMessageIDV2(meId)
        : `fh-${Date.now().toString(36)}`;
    const content = [encNode];
    if (
      encrypted?.shouldIncludeDeviceIdentity &&
      sock.authState?.creds?.account &&
      typeof baileys?.encodeSignedDeviceIdentity === 'function'
    ) {
      content.push({
        tag: 'device-identity',
        attrs: {},
        content: baileys.encodeSignedDeviceIdentity(sock.authState.creds.account, true),
      });
    }
    await sock.sendNode({
      tag: 'message',
      attrs: {
        id: msgId,
        to: destination,
        type: 'text',
        category: 'peer',
        push_priority: 'high_force',
      },
      content,
    });
    return msgId;
  }

  async function persistFullHistoryStatus(id, patch) {
    writePersistedMeta(id, {
      fullHistoryRequestedAt: patch.fullHistoryRequestedAt,
      fullHistoryRequestStatus: patch.fullHistoryRequestStatus,
      fullHistoryRequestVersion: FULL_HISTORY_REQUEST_VERSION,
    });
    const meta = ensureMeta(id);
    await meta.handlers?.onHistoryStatus?.({
      sessionId: id,
      fullHistoryDays: FULL_HISTORY_DAYS,
      fullHistoryRequestVersion: FULL_HISTORY_REQUEST_VERSION,
      ...patch,
    });
  }

  function logFullHistoryError(stage, err, extra = {}) {
    const info = describeSafeError(err);
    logCounts('full-history-request', {
      status: 'error',
      days: FULL_HISTORY_DAYS,
      stage,
      name: info.name,
      code: info.statusCode === '' ? 'none' : info.statusCode,
      message: info.message,
      ...extra,
    });
    return info;
  }

  async function waitForStableHistoryConnection(id, sock) {
    if (timing.historyStableDelayMs > 0) {
      await sleep(timing.historyStableDelayMs);
    }
    const live = sockets.get(id);
    const entry = runtimeState.get(id);
    return Boolean(live && live === sock && entry?.status === 'connected' && socketState(live) === 'open');
  }

  async function requestFullHistoryIfEmpty(id, sock) {
    const meta = ensureMeta(id);
    const entry = runtimeState.get(id);
    if (!sock || entry?.status !== 'connected') {
      logCounts('full-history-request', { status: 'skipped', reason: 'not-connected' });
      return false;
    }
    if (typeof meta.handlers?.isHistoryStoreEmpty !== 'function') {
      logCounts('full-history-request', { status: 'skipped', reason: 'no-store' });
      return false;
    }
    let empty = false;
    try {
      empty = Boolean(await meta.handlers.isHistoryStoreEmpty(id));
    } catch (err) {
      const info = describeSafeError(err);
      logCounts('sync-error', {
        event: 'full-history-empty-check',
        count: 1,
        name: info.name,
        message: info.message,
      });
      return false;
    }
    if (!empty) {
      logCounts('full-history-request', { status: 'skipped', reason: 'store-not-empty' });
      return false;
    }
    const persisted = readPersistedMeta(id);
    let syncStatus = null;
    try {
      syncStatus = (await meta.handlers?.getHistorySyncStatus?.(id)) || null;
    } catch {
      syncStatus = null;
    }
    const attempt = readFullHistoryAttempt(persisted, syncStatus);
    const retryFailed = shouldRetryFailedFullHistory(attempt);
    if (attempt.version >= FULL_HISTORY_REQUEST_VERSION || (attempt.requestedAt && !retryFailed)) {
      logCounts('full-history-request', { status: 'skipped', reason: 'already-requested' });
      return false;
    }
    if (!canSendRawPeer(sock) && typeof sock.sendPeerDataOperationMessage !== 'function') {
      logCounts('full-history-request', { status: 'unavailable' });
      return false;
    }
    let requestType = FULL_HISTORY_SYNC_ON_DEMAND;
    try {
      const baileys = await getBaileys();
      requestType =
        baileys?.proto?.Message?.PeerDataOperationRequestType?.FULL_HISTORY_SYNC_ON_DEMAND ??
        FULL_HISTORY_SYNC_ON_DEMAND;
    } catch {
      requestType = FULL_HISTORY_SYNC_ON_DEMAND;
    }
    const requestedAt = new Date().toISOString();
    const pdoMessage = {
      peerDataOperationRequestType: requestType,
      fullHistorySyncOnDemandRequest: {
        requestMetadata: { requestId: `fh-${Date.now().toString(36)}` },
        historySyncConfig: { ...FULL_HISTORY_SYNC_CONFIG },
      },
    };
    try {
      await sendOwnPhoneFullHistoryRequest(sock, pdoMessage);
    } catch (err) {
      const info = logFullHistoryError('send', err, retryFailed ? { retry: 1 } : {});
      try {
        await persistFullHistoryStatus(id, {
          fullHistoryRequestedAt: requestedAt,
          fullHistoryRequestStatus: 'error',
          fullHistoryRequestStage: 'send',
          fullHistoryErrorName: info.name,
          fullHistoryErrorCode: info.statusCode === '' ? null : info.statusCode,
          fullHistoryErrorMessage: info.message,
        });
      } catch (persistErr) {
        logFullHistoryError('persist', persistErr, retryFailed ? { retry: 1 } : {});
      }
      return false;
    }
    try {
      await persistFullHistoryStatus(id, {
        fullHistoryRequestedAt: requestedAt,
        fullHistoryRequestStatus: 'sent',
        fullHistoryRequestStage: 'send',
        fullHistoryErrorName: '',
        fullHistoryErrorCode: null,
        fullHistoryErrorMessage: '',
      });
      logCounts('full-history-request', {
        status: 'sent',
        days: FULL_HISTORY_DAYS,
        ...(retryFailed ? { retry: 1 } : {}),
      });
      return true;
    } catch (err) {
      logFullHistoryError('persist', err, retryFailed ? { retry: 1 } : {});
      writePersistedMeta(id, {
        fullHistoryRequestedAt: requestedAt,
        fullHistoryRequestStatus: 'sent',
        fullHistoryRequestVersion: FULL_HISTORY_REQUEST_VERSION,
      });
      return true;
    }
  }

  async function fetchMissingHistory(id) {
    const meta = ensureMeta(id);
    const sock = sockets.get(id);
    const entry = runtimeState.get(id);
    if (!sock || entry?.status !== 'connected' || meta.recoveringHistory || meta.fetchingMissingHistory) return;
    meta.fetchingMissingHistory = true;
    try {
      const selected = selectHistoryFetchTargets(await meta.handlers?.listHistoryChats?.(id), { onlyEmpty: true });
      logCounts('history-fetch', {
        conversations: selected.conversations.length,
        contacts: selected.contacts.length,
      });
      for (const chat of selected.targets) {
        const fetched = await fetchOneChatHistory(id, sock, chat);
        if (fetched) await sleep(timing.historyChatGapMs);
      }
    } finally {
      meta.fetchingMissingHistory = false;
    }
  }

  async function recoverHistory(id, sock) {
    const meta = ensureMeta(id);
    const entry = runtimeState.get(id);
    if (!sock || entry?.status !== 'connected') return;
    if (meta.recoveringHistory) return;
    meta.recoveringHistory = true;
    try {
      await meta.handlers?.onHistoryStatus?.({
        sessionId: id,
        status: 'recovering',
        note: 'Memulihkan kontak dan riwayat dari sesi yang ada.',
      });
      try {
        await sock.resyncAppState?.(
          ['critical_block', 'critical_unblock_low', 'regular_high', 'regular_low', 'regular'],
          false
        );
      } catch {
        logCounts('sync-error', { event: 'app-state', count: 1 });
      }
      await sleep(timing.historyRecoverDelayMs);
      const stable = await waitForStableHistoryConnection(id, sock);
      if (!stable) {
        logCounts('full-history-request', { status: 'skipped', reason: 'not-stable' });
      } else {
        await requestFullHistoryIfEmpty(id, sock);
      }
      await sleep(timing.historyRecoverDelayMs);
      let fetched = 0;
      const pull = async () => {
        const selected = selectHistoryFetchTargets(await meta.handlers?.listHistoryChats?.(id));
        logCounts('history-recover', {
          conversations: selected.conversations.length,
          contacts: selected.contacts.length,
        });
        for (const chat of selected.targets) {
          const ok = await fetchOneChatHistory(id, sock, chat);
          if (ok) {
            fetched += 1;
            await sleep(timing.historyChatGapMs);
          }
        }
        return selected.targets.length;
      };
      let knownChats = await pull();
      await sleep(timing.historyRecoverDelayMs);
      knownChats = Math.max(knownChats, await pull());
      await meta.handlers?.onHistoryStatus?.({
        sessionId: id,
        status: 'idle',
        fetchedChats: fetched,
        recoveredAt: new Date().toISOString(),
        limitation:
          knownChats === 0
            ? 'Daftar chat belum tersedia dari app-state. Riwayat penuh pairing mungkin sudah lewat; on-demand menunggu chat muncul atau HP online.'
            : 'Pemulihan on-demand bergantung pada HP utama online dan batas riwayat WhatsApp.',
      });
    } finally {
      meta.recoveringHistory = false;
      void fetchMissingHistory(id);
    }
  }

  function emitMessageStatus(id, waMessageId, status, errorCode = '') {
    if (status === 'failed') {
      logCounts('send-rejected', { session: id, code: errorCode || 'unknown', source: 'server-ack' });
    }
    try {
      ensureMeta(id).handlers?.onMessageStatus?.({
        sessionId: id,
        waMessageId,
        status,
        ...(errorCode ? { errorCode: String(errorCode) } : {}),
      });
    } catch {
      logCounts('sync-error', { event: 'message-status', count: 1 });
    }
  }

  function waitForAck(waMessageId) {
    let done;
    const promise = new Promise((resolve) => {
      const timer = setTimeout(() => done(null), timing.ackTimeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
      done = (result) => {
        clearTimeout(timer);
        ackWaiters.delete(waMessageId);
        resolve(result);
      };
      ackWaiters.set(waMessageId, done);
    });
    return { promise, cancel: () => done(null) };
  }

  /** ID pesan dibuat sebelum kirim agar kirim ulang tidak menggandakan pesan di penerima. */
  async function createMessageId(sessionId) {
    const sock = sockets.get(sanitizeSessionId(sessionId));
    try {
      const baileys = await getBaileys();
      const made = baileys.generateMessageIDV2?.(sock?.user?.id);
      if (made) return made;
    } catch {
      // pakai ID lokal
    }
    return `3EB0${randomBytes(9).toString('hex').toUpperCase()}`;
  }

  async function openSocket(session, handlers = {}, { reconnect = false } = {}) {
    const id = sanitizeSessionId(session.id);
    const entry = ensureRuntimeEntry({ ...session, id });
    const meta = ensureMeta(id);
    meta.sessionRef = { ...session, id, name: session.name || entry.name };
    meta.handlers = { ...meta.handlers, ...handlers };
    meta.opening = true;
    meta.stoppedManually = false;

    if (entry.status !== 'connected') {
      preserveLastDisconnect(id, entry);
    }

    if (!reconnect) {
      entry.status = 'connecting';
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
        // Lepas dulu agar event close dari socket lama diabaikan.
        sockets.delete(id);
        try {
          previous.end?.(undefined);
        } catch {
          // ignore
        }
      }

      const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['Urus Chat', 'Chrome', '1.0.0'],
        markOnlineOnConnect: false,
        keepAliveIntervalMs: 30000,
        syncFullHistory: true,
        shouldSyncHistoryMessage: () => true,
        // Dipakai Baileys bila penerima meminta pesan dikirim ulang (retry receipt).
        getMessage: async (key) => {
          const text = await meta.handlers?.getOutgoingText?.(key?.id || '');
          return text ? { conversation: text } : undefined;
        },
      });

      sockets.set(id, sock);
      startWatchdog();
      await reportOwnIdentity(id, sock);
      const authGeneration = authGenerations.get(id) || 0;
      let sawQr = false;
      let opened = false;
      sock.ev.on('creds.update', () => {
        touch(id);
        if ((authGenerations.get(id) || 0) !== authGeneration) return;
        void saveCreds();
      });

      sock.ev.on('connection.update', async (update) => {
        const current = sockets.get(id);
        if (current !== sock) return;
        touch(id);
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
          sawQr = true;
          writeSidecar(id, { pairingIncomplete: true });
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 1 });
            if (sockets.get(id) !== sock) return;
            entry.qrDataUrl = qrDataUrl;
            entry.status = 'qr';
            entry.online = false;
            emitStatus(id);
            logConnection(id, 'qr', { ready: 1 });
          } catch (err) {
            entry.lastError = err?.message || 'Gagal membentuk QR';
            emitStatus(id);
          }
        }
        if (connection === 'open') {
          opened = true;
          meta.freshQrBudget = 0;
          meta.reconnectAttempt = 0;
          meta.badSessionAttempts = 0;
          meta.needsRescan = false;
          meta.stoppedManually = false;
          entry.status = 'connected';
          entry.qrDataUrl = null;
          entry.lastError = null;
          entry.needsRescan = false;
          meta.awaitingQr = false;
          writeSidecar(id, {
            stoppedManually: false,
            needsRescan: false,
            badSessionAttempts: 0,
            awaitingQr: false,
            pairingIncomplete: false,
          });
          logConnection(id, 'open', { status: 'connected' });
          void reportOwnIdentity(id, sock).then(() => resolveUnknownLids(id, sock));
          await fillAccountInfo(id, sock);
          try {
            await sock.sendPresenceUpdate?.('unavailable');
            meta.presenceUnavailable = true;
            entry.online = true;
          } catch {
            entry.online = true;
          }
          emitStatus(id);
          void recoverHistory(id, sock);
        } else if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const loggedOut = statusCode === (DisconnectReason?.loggedOut ?? 401);
          const badSession = statusCode === (DisconnectReason?.badSession ?? 500);
          const timedOut = statusCode === (DisconnectReason?.timedOut ?? 408);
          const wasQr = entry.status === 'qr';
          sockets.delete(id);
          entry.qrDataUrl = null;
          entry.online = false;
          if (shuttingDown) {
            entry.status = 'disconnected';
            entry.online = false;
            emitStatus(id);
            return;
          }
          if (meta.stoppedManually) {
            entry.status = 'disconnected';
            recordDisconnect(id, {
              statusCode,
              reason: 'Koneksi WhatsApp diputus secara manual.',
              needsRescan: false,
              event: 'manual-close',
            });
            emitStatus(id);
            return;
          }
          // 515 saat QR tampil berarti scan berhasil: harus disambung ulang, bukan dianggap QR ditutup.
          const restartRequired = statusCode === (DisconnectReason?.restartRequired ?? 515);
          if (wasQr && !restartRequired && (timedOut || hasRecordedLastDisconnect(id))) {
            finishQrPairingClose(id, {
              statusCode,
              timedOut,
              event: timedOut ? 'qr-expired' : 'qr-close',
            });
            emitStatus(id);
            return;
          }
          // Ditolak 401 sebelum ada QR: kredensial basi. Arsipkan dan buat QR baru, sekali saja.
          if (loggedOut && !opened && !sawQr && meta.freshQrBudget > 0) {
            meta.freshQrBudget -= 1;
            entry.status = 'connecting';
            recordDisconnect(id, {
              statusCode,
              reason: describeDisconnectReason(401, { needsRescan: true }),
              needsRescan: true,
              event: 'stale-creds',
            });
            discardInvalidAuth(id);
            emitStatus(id);
            scheduleFreshQr(id);
            return;
          }
          if (loggedOut) {
            meta.needsRescan = true;
            entry.status = 'disconnected';
            recordDisconnect(id, {
              statusCode,
              reason: describeDisconnectReason(401, { needsRescan: true }),
              needsRescan: true,
            });
            emitStatus(id);
            return;
          }
          if (badSession) {
            meta.badSessionAttempts = (meta.badSessionAttempts || 0) + 1;
            const limit = Number(timing.badSessionRetryLimit || 3);
            if (meta.badSessionAttempts > limit) {
              meta.needsRescan = true;
              entry.status = 'disconnected';
              recordDisconnect(id, {
                statusCode,
                reason: describeDisconnectReason(500, { needsRescan: true }),
                needsRescan: true,
              });
              emitStatus(id);
              return;
            }
            entry.status = 'connecting';
            recordDisconnect(id, {
              statusCode,
              reason: describeDisconnectReason(500),
              needsRescan: false,
              event: 'bad-session-retry',
            });
            emitStatus(id);
            scheduleReconnect(id, { statusCode, DisconnectReason, reason: 'bad-session' });
            return;
          }
          entry.status = 'connecting';
          recordDisconnect(id, {
            statusCode,
            reason:
              statusCode === (DisconnectReason?.restartRequired ?? 515)
                ? describeDisconnectReason(515)
                : describeDisconnectReason(statusCode),
            needsRescan: false,
          });
          emitStatus(id);
          scheduleReconnect(id, { statusCode, DisconnectReason });
        }
      });

      // Ack server untuk pesan keluar: tanpa atribut error berarti WhatsApp menerima pesan.
      sock.ws?.on?.('CB:ack,class:message', (node) => {
        const waMessageId = node?.attrs?.id || '';
        if (!waMessageId) return;
        const errorCode = node.attrs.error || '';
        ackWaiters.get(waMessageId)?.({ errorCode });
        emitMessageStatus(id, waMessageId, errorCode ? 'failed' : 'sent', errorCode);
      });
      sock.ev.on('messages.update', (updates) => {
        for (const item of updates || []) {
          if (!item?.key?.fromMe || !item.key.id) continue;
          const status = deliveryStatusFromWa(item.update?.status);
          if (!status) continue;
          const errorCode = status === 'failed' ? item.update?.messageStubParameters?.[0] || '' : '';
          if (status === 'failed') ackWaiters.get(item.key.id)?.({ errorCode: errorCode || 'error' });
          emitMessageStatus(id, item.key.id, status, errorCode);
        }
      });
      sock.ev.on('messages.upsert', (upsert) => {
        void handleIncomingUpsert(id, sock, upsert);
      });
      sock.ev.on('messaging-history.set', (history) => {
        void handleHistorySet(id, history);
      });
      sock.ev.on('chats.upsert', (chats) => {
        void handleChats(id, chats, 'upsert');
      });
      sock.ev.on('chats.update', (chats) => {
        void handleChats(id, chats, 'update');
      });
      sock.ev.on('contacts.upsert', (contacts) => {
        void handleContacts(id, contacts, 'upsert');
      });
      sock.ev.on('contacts.update', (contacts) => {
        void handleContacts(id, contacts, 'update');
      });
      sock.ev.on('lid-mapping.update', (mapping) => {
        if (!mapping?.lid || !mapping?.pn) return;
        void ensureMeta(id).handlers?.onPhoneShare?.({ sessionId: id, lid: mapping.lid, jid: mapping.pn });
      });

      meta.opening = false;
      return publicSessionView(entry);
    } catch (err) {
      meta.opening = false;
      entry.status = 'disconnected';
      entry.online = false;
      recordDisconnect(id, {
        statusCode: err?.output?.statusCode ?? err?.statusCode ?? null,
        reason: describeDisconnectReason(null, { startFailed: true }),
        needsRescan: false,
        event: 'start-failed',
      });
      emitStatus(id);
      if (!meta.stoppedManually && !meta.needsRescan) {
        scheduleReconnect(id, { reason: 'start-failed' });
      }
      return publicSessionView(entry);
    }
  }

  async function startSession(session, handlers = {}, { restore = false } = {}) {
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
      persistAccountSnapshot(id, entry);
      // Restore setelah restart harus tetap login tanpa QR; Sambungkan boleh membuang sesi basi.
      if (restore ? meta.needsRescan : needsFreshQr(id)) {
        discardInvalidAuth(id);
        entry.needsRescan = false;
      }
      meta.freshQrBudget = restore ? 0 : 1;
      meta.stoppedManually = false;
      meta.awaitingQr = false;
      writeSidecar(id, { stoppedManually: false, awaitingQr: false });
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
    startWatchdog();
    const restored = [];
    for (const session of storeSessions) {
      const id = sanitizeSessionId(session.id);
      const entry = ensureRuntimeEntry({ ...session, id });
      const meta = ensureMeta(id);
      meta.handlers = { ...meta.handlers, ...handlers };
      meta.sessionRef = { ...session, id, name: session.name || entry.name };
      const sidecar = readSidecar(id);
      meta.awaitingQr = Boolean(sidecar.awaitingQr);
      if (meta.stoppedManually || meta.needsRescan || meta.awaitingQr) {
        entry.status = 'disconnected';
        entry.online = false;
        entry.needsRescan = Boolean(meta.needsRescan);
        emitStatus(id);
        logConnection(id, 'restore-skip', {
          manual: meta.stoppedManually ? 1 : 0,
          needsRescan: meta.needsRescan ? 1 : 0,
          awaitingQr: meta.awaitingQr ? 1 : 0,
        });
        continue;
      }
      if (!credsExist(id)) continue;
      logConnection(id, 'restore', { creds: 1 });
      restored.push(await startSession(session, handlers, { restore: true }));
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
    recordDisconnect(id, {
      statusCode: null,
      reason: 'Koneksi WhatsApp diputus secara manual.',
      needsRescan: false,
      event: 'manual-disconnect',
    });
    writeSidecar(id, { stoppedManually: true, needsRescan: false, awaitingQr: false });

    if (removeAuth) {
      archiveSessionFolder(id);
      runtimeState.delete(id);
      sessionMeta.delete(id);
    }

    return entry ? publicSessionView(entry) : { id, status: 'disconnected', qrDataUrl: null, workerPort };
  }

  async function sendTextMessage(sessionId, phone, text, options = {}) {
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
      const preferredJid = String(options.remoteJid || '');
      let jid = '';
      if (preferredJid && (preferredJid.endsWith('@s.whatsapp.net') || isLidJid(preferredJid))) {
        jid = preferredJid;
      } else if (digits) {
        jid = `${digits}@s.whatsapp.net`;
      }
      if (!jid) {
        return { deliveredViaBaileys: false, reason: 'invalid-phone' };
      }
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
      const waMessageId = String(options.messageId || '') || (await createMessageId(id));
      let lastError = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const liveSock = sockets.get(id);
        if (!liveSock || runtimeState.get(id)?.status !== 'connected' || socketState(liveSock) !== 'open') {
          return { deliveredViaBaileys: false, reason: 'session-not-connected', waMessageId };
        }
        try {
          await liveSock.sendPresenceUpdate?.('composing', jid);
        } catch {
          // presence opsional
        }
        const canAwaitAck = typeof liveSock.ws?.on === 'function';
        const ack = canAwaitAck ? waitForAck(waMessageId) : null;
        try {
          const sent = await liveSock.sendMessage(jid, { text: body }, { messageId: waMessageId });
          try {
            await liveSock.sendPresenceUpdate?.('paused', jid);
          } catch {
            // presence opsional
          }
          meta.lastSendAt = Date.now();
          touch(id);
          const finalId = sent?.key?.id || waMessageId;
          if (!ack) return { deliveredViaBaileys: true, jid, waMessageId: finalId };
          const result = await ack.promise;
          if (!result) return { deliveredViaBaileys: false, pending: true, jid, waMessageId: finalId };
          if (result.errorCode) {
            return {
              deliveredViaBaileys: false,
              reason: `rejected-${result.errorCode}`,
              jid,
              waMessageId: finalId,
            };
          }
          return { deliveredViaBaileys: true, jid, waMessageId: finalId };
        } catch (err) {
          ack?.cancel();
          lastError = err;
          logCounts('send-error', { session: id, attempt: attempt + 1, jid: jidKind(jid), ...describeSendError(err, body) });
          if (attempt < 2) {
            await sleep(retryDelays[attempt] || retryDelays[retryDelays.length - 1] || 2000);
          }
        }
      }
      return {
        deliveredViaBaileys: false,
        reason: describeSendError(lastError, body).message || 'send-failed',
        waMessageId,
      };
    } finally {
      release();
    }
  }

  async function shutdown() {
    shuttingDown = true;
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
    createMessageId,
    recoverHistory: async (sessionId) => {
      const id = sanitizeSessionId(sessionId);
      const sock = sockets.get(id);
      return recoverHistory(id, sock);
    },
    shutdown,
    credsExist,
  };
}
