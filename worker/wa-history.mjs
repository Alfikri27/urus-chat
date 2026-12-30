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

export function resolveMessageIdentity(msg = {}, lidMap = {}) {
  const remoteJid = String(msg?.key?.remoteJid || msg?.remoteJid || '');
  // Baileys 7 menaruh alamat alternatif (PN <-> LID) di remoteJidAlt.
  const alt = String(msg?.key?.remoteJidAlt || '').replace(/:\d+@/, '@');
  const senderPn =
    msg?.key?.senderPn || msg?.key?.participantPn || msg?.senderPn || (isPhoneJid(alt) ? alt : '');
  const senderLid = msg?.key?.senderLid || msg?.senderLid || (isLidJid(alt) ? alt : '');
  const mappedPhone = lidMap[remoteJid] || lidMap[senderLid] || '';
  let phone = '';
  if (isPhoneJid(remoteJid)) phone = phoneFromJid(remoteJid);
  else if (senderPn) phone = phoneFromJid(senderPn);
  else if (mappedPhone) phone = mappedPhone;
  const lid = isLidJid(remoteJid) ? remoteJid : senderLid || '';
  return {
    remoteJid,
    phone,
    lid,
    waJid: isPhoneJid(remoteJid) ? remoteJid : senderPn || '',
  };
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
