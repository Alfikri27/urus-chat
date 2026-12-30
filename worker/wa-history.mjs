const STATUS_BROADCAST = 'status@broadcast';
const HISTORY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function jidUser(jid) {
  return String(jid || '')
    .split('@')[0]
    .split(':')[0];
}

export function phoneFromJid(jid) {
  const digits = jidUser(jid).replace(/\D/g, '');
  return digits ? `+${digits}` : '';
}

export function isLidJid(jid) {
  return String(jid || '').endsWith('@lid');
}

export function isPhoneJid(jid) {
  const value = String(jid || '');
  return value.endsWith('@s.whatsapp.net') || value.endsWith('@c.us');
}

export function shouldIgnoreChatJid(jid) {
  const remoteJid = String(jid || '');
  if (!remoteJid) return true;
  if (remoteJid === STATUS_BROADCAST || remoteJid.endsWith('@broadcast')) return true;
  if (remoteJid.endsWith('@newsletter')) return true;
  if (remoteJid.endsWith('@g.us')) return true;
  return false;
}

export function toEpochMs(value) {
  if (value == null || value === '') return 0;
  if (typeof value === 'object' && typeof value.toNumber === 'function') {
    return toEpochMs(value.toNumber());
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n > 1e12 ? n : n * 1000;
}

export function timestampToIso(value, fallback = new Date().toISOString()) {
  const ms = toEpochMs(value);
  if (!ms) return fallback;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

export function isWithinHistoryWindow(isoOrTs, now = Date.now(), windowMs = HISTORY_WINDOW_MS) {
  const ms = typeof isoOrTs === 'string' ? Date.parse(isoOrTs) : toEpochMs(isoOrTs);
  if (!Number.isFinite(ms) || ms <= 0) return true;
  return now - ms <= windowMs;
}

/** Nomor E.164 ("+62...") dari teks nomor atau JID nomor. Selain itu '' (LID, "+62", "0@..."). */
export function toE164(value) {
  let raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.includes('@')) {
    if (!/@(s\.whatsapp\.net|c\.us|hosted)$/.test(raw)) return '';
    raw = jidUser(raw);
  }
  if (!/^\+?[\d\s().-]+$/.test(raw)) return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  if (digits.length < 8 || digits.length > 15 || digits.startsWith('0') || digits.startsWith('620')) return '';
  return `+${digits}`;
}

/** Buang akhiran perangkat ("628:12@..." -> "628@..."). */
export function bareJid(jid) {
  return String(jid || '').replace(/:\d+@/, '@');
}

/**
 * Nomor akun sendiri tidak boleh tercatat sebagai nomor pelanggan: pada pesan fromMe
 * alamat alternatif bisa berisi nomor pemilik.
 */
export function isOwnNumberMismatch(phone, lid, own) {
  if (!phone || !lid || !own?.pns?.has(phone)) return false;
  return !own.lids?.has(bareJid(lid));
}

export function resolveMessageIdentity(msg = {}, lidMap = {}, own = null) {
  const key = msg?.key || {};
  const remoteJid = String(key.remoteJid || msg?.remoteJid || '');
  // Baileys 7 menaruh alamat alternatif (PN <-> LID) di remoteJidAlt / participantAlt.
  const alts = [key.remoteJidAlt, key.participantAlt].map(bareJid);
  const fromMe = Boolean(key.fromMe);
  const lid = isLidJid(remoteJid)
    ? bareJid(remoteJid)
    : bareJid(key.senderLid || msg?.senderLid || alts.find(isLidJid) || '');
  const candidates = [
    isPhoneJid(remoteJid) ? remoteJid : '',
    // senderPn/participantPn menunjuk pengirim; pada pesan sendiri itu nomor pemilik.
    ...(fromMe ? [] : [key.senderPn, key.participantPn, msg?.senderPn]),
    ...alts.filter(isPhoneJid),
    lidMap[remoteJid],
    lidMap[lid],
  ];
  let phone = '';
  for (const candidate of candidates) {
    const next = toE164(candidate);
    if (next && !isOwnNumberMismatch(next, lid, own)) {
      phone = next;
      break;
    }
  }
  let waJid = '';
  if (isPhoneJid(remoteJid)) waJid = bareJid(remoteJid);
  else if (phone) waJid = `${phone.slice(1)}@s.whatsapp.net`;
  return { remoteJid, phone, lid, waJid };
}

export function contactDisplayName(contact = {}, fallback = 'Pelanggan WA') {
  return String(contact.name || contact.notify || contact.verifiedName || fallback).trim() || fallback;
}

function asLidJid(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.endsWith('@lid')) return raw;
  if (/^\d+$/.test(raw)) return `${raw}@lid`;
  return raw;
}

function asPhoneJid(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (isPhoneJid(raw)) return raw;
  const digits = raw.replace(/\D/g, '');
  return digits ? `${digits}@s.whatsapp.net` : '';
}

export function normalizeLidPnMapping(row = {}) {
  const lid = asLidJid(row.lidJid || row.lid || row.lidPn || (isLidJid(row.id) ? row.id : ''));
  const jid = asPhoneJid(row.pnJid || row.jid || row.phoneNumber || row.pn || (isPhoneJid(row.id) ? row.id : ''));
  if (!lid || !jid || !isLidJid(lid) || !isPhoneJid(jid)) return null;
  return { lid, jid };
}

export function collectLidPnMappings(history = {}) {
  const rows = [
    ...(Array.isArray(history.lidPnMappings) ? history.lidPnMappings : []),
    ...(Array.isArray(history.phoneNumberToLidMappings) ? history.phoneNumberToLidMappings : []),
  ];
  const seen = new Set();
  const mappings = [];
  for (const row of rows) {
    const mapped = normalizeLidPnMapping(row);
    if (!mapped) continue;
    const key = `${mapped.lid}|${mapped.jid}`;
    if (seen.has(key)) continue;
    seen.add(key);
    mappings.push(mapped);
  }
  return mappings;
}

export function messageDedupKey({ sessionId, remoteJid, waMessageId }) {
  return [sessionId || '', remoteJid || '', waMessageId || ''].join('|');
}

export { HISTORY_WINDOW_MS, STATUS_BROADCAST };
