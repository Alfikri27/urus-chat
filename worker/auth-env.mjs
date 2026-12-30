/** Muat env login untuk worker dari file (PM2 hanya memberi PORT). Env proses tetap diutamakan. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnvContent } from './env.mjs';

const WORKER_DIR = path.dirname(fileURLToPath(import.meta.url));
const KEYS = [
  'URUS_CHAT_OWNER_EMAIL',
  'URUS_CHAT_OWNER_PASSWORD',
  'URUS_CHAT_SESSION_SECRET',
  'URUS_CHAT_INTERNAL_SECRET',
  'URUS_CHAT_ALLOWED_ORIGINS',
];

export function authEnvFiles(env = process.env) {
  if (env.URUS_CHAT_AUTH_ENV_FILE) return [env.URUS_CHAT_AUTH_ENV_FILE];
  // app/.env.local hanya ada di komputer pengembangan.
  return [path.join(WORKER_DIR, 'secrets', 'auth.env'), path.join(WORKER_DIR, '..', 'app', '.env.local')];
}

/** Hanya mengisi kunci yang belum ada. Nilai tidak pernah dicetak. */
export function loadAuthEnv(env = process.env, files = authEnvFiles(env)) {
  for (const file of files) {
    let parsed;
    try {
      parsed = parseEnvContent(fs.readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    for (const key of KEYS) {
      // Next.js membaca \$ sebagai $, jadi samakan di sini.
      if (!env[key] && parsed[key]) env[key] = parsed[key].replace(/\\\$/g, '$');
    }
  }
  return env;
}
