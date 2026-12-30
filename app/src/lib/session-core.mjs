/**
 * Sesi pemilik Urus Chat: cookie bertanda tangan HMAC dan secret internal antar-server.
 * File ini HARUS identik di worker/session-core.mjs dan app/src/lib/session-core.mjs (dijaga tes).
 * Semua nilai hanya dari env. Env tidak lengkap = semua ditolak.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'urus_chat_session';
export const INTERNAL_HEADER = 'x-urus-internal-secret';
export const SESSION_MAX_AGE_S = 7 * 24 * 60 * 60;
export const MIN_SECRET = 32;

/** @typedef {Record<string, string | undefined>} Env */

/** @param {Env} env */
function config(env) {
  const email = String(env.URUS_CHAT_OWNER_EMAIL || '').trim().toLowerCase();
  const password = String(env.URUS_CHAT_OWNER_PASSWORD || '');
  const secret = String(env.URUS_CHAT_SESSION_SECRET || '');
  if (!email || !password || secret.length < MIN_SECRET) return null;
  return { email, password, secret };
}

/** @param {Env} [env] */
export function isAuthConfigured(env = process.env) {
  return config(env) !== null;
}

const digest = (/** @type {string} */ value) => createHash('sha256').update(value).digest();
const same = (/** @type {string} */ a, /** @type {string} */ b) => timingSafeEqual(digest(a), digest(b));

/** @param {unknown} email @param {unknown} password @param {Env} [env] */
export function checkCredentials(email, password, env = process.env) {
  const c = config(env);
  if (!c || typeof email !== 'string' || typeof password !== 'string') return false;
  const emailOk = same(email.trim().toLowerCase(), c.email);
  const passwordOk = same(password, c.password);
  return emailOk && passwordOk;
}

// Kata sandi ikut jadi kunci supaya sesi lama gugur saat kata sandi diganti.
function sign(/** @type {string} */ payload, /** @type {{password: string, secret: string}} */ c) {
  return createHmac('sha256', `${c.secret}\n${c.password}`).update(payload).digest('base64url');
}

/** @param {Env} [env] @param {number} [now] */
export function createSessionToken(env = process.env, now = Date.now()) {
  const c = config(env);
  if (!c) throw new Error('Login pemilik belum dikonfigurasi.');
  const payload = Buffer.from(JSON.stringify({ sub: c.email, exp: now + SESSION_MAX_AGE_S * 1000 })).toString('base64url');
  return `${payload}.${sign(payload, c)}`;
}

/** @param {unknown} token @param {Env} [env] @param {number} [now] */
export function verifySessionToken(token, env = process.env, now = Date.now()) {
  const c = config(env);
  if (!c || typeof token !== 'string') return false;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return false;
  if (!same(signature, sign(payload, c))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return (
      data.sub === c.email &&
      typeof data.exp === 'number' &&
      data.exp > now &&
      data.exp <= now + (SESSION_MAX_AGE_S + 60) * 1000
    );
  } catch {
    return false;
  }
}

/** Cek header Cookie mentah. @param {unknown} header @param {Env} [env] */
export function hasValidSessionCookie(header, env = process.env) {
  return String(header || '')
    .split(';')
    .some((part) => {
      const eq = part.indexOf('=');
      return eq > 0 && part.slice(0, eq).trim() === SESSION_COOKIE && verifySessionToken(part.slice(eq + 1).trim(), env);
    });
}

/** Secret antar-server yang valid, atau string kosong. @param {Env} [env] */
export function internalSecret(env = process.env) {
  const value = String(env.URUS_CHAT_INTERNAL_SECRET || '');
  return value.length >= MIN_SECRET ? value : '';
}

/** @param {unknown} value @param {Env} [env] */
export function isInternalSecret(value, env = process.env) {
  const expected = internalSecret(env);
  return Boolean(expected) && typeof value === 'string' && same(value, expected);
}
