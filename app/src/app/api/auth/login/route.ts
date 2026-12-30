import { clearFailures, clientIp, recordFailure, retryAfter } from '@/lib/login-limit';
import { sessionCookie } from '@/lib/session-cookie';
import { SESSION_MAX_AGE_S, checkCredentials, createSessionToken, isAuthConfigured } from '@/lib/session-core.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const reply = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.includes('application/json')) {
    return reply({ error: 'Permintaan tidak valid.' }, 415);
  }
  let body: { email?: unknown; password?: unknown } = {};
  try {
    body = (await req.json()) ?? {};
  } catch {
    return reply({ error: 'Permintaan tidak valid.' }, 400);
  }
  if (!isAuthConfigured()) return reply({ error: 'Login belum tersedia di server ini.' }, 503);

  // Tidak ada await antara cek dan catat, jadi percobaan paralel tidak bisa melewati batas.
  const ip = clientIp(req);
  const wait = retryAfter(ip);
  if (wait) {
    return reply({ error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' }, 429, { 'retry-after': String(wait) });
  }
  if (!checkCredentials(body.email, body.password)) {
    recordFailure(ip);
    return reply({ error: 'Email atau password salah.' }, 401);
  }
  clearFailures(ip);
  return reply({ ok: true }, 200, { 'set-cookie': sessionCookie(req, createSessionToken(), SESSION_MAX_AGE_S) });
}
