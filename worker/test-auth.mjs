/** Kredensial palsu khusus tes. */
import { INTERNAL_HEADER } from './session-core.mjs';

export const TEST_AUTH_ENV = {
  URUS_CHAT_OWNER_EMAIL: 'pemilik@contoh.test',
  URUS_CHAT_OWNER_PASSWORD: 'kata-sandi-uji',
  URUS_CHAT_SESSION_SECRET: 's'.repeat(40),
  URUS_CHAT_INTERNAL_SECRET: 'i'.repeat(40),
};

export function authFetch(url, init = {}) {
  return globalThis.fetch(url, {
    ...init,
    headers: { [INTERNAL_HEADER]: TEST_AUTH_ENV.URUS_CHAT_INTERNAL_SECRET, ...(init.headers || {}) },
  });
}
