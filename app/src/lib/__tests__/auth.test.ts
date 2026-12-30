import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { POST as login } from '../../app/api/auth/login/route';
import { POST as logout } from '../../app/api/auth/logout/route';
import { GET as sessionStatus } from '../../app/api/auth/session/route';
import { GET as mcpGet, POST as mcpPost } from '../../app/api/mcp/route';
import { proxy } from '../../proxy';
import { loadLiveWorkerSnapshot } from '../mcp-data';
import { WINDOW_MS, recordFailure, retryAfter } from '../login-limit';
import { INTERNAL_HEADER, SESSION_COOKIE, SESSION_MAX_AGE_S, createSessionToken, verifySessionToken } from '../session-core.mjs';

const ENV = {
  URUS_CHAT_OWNER_EMAIL: 'pemilik@contoh.test',
  URUS_CHAT_OWNER_PASSWORD: 'kata-sandi-uji',
  URUS_CHAT_SESSION_SECRET: 's'.repeat(40),
  URUS_CHAT_INTERNAL_SECRET: 'i'.repeat(40),
  URUS_CHAT_MCP_TOKEN: 'token-mcp-uji',
};
Object.assign(process.env, ENV);

const loginRequest = (email: string, password: string, ip: string) =>
  new Request('http://app.test/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email, password }),
  });
const good = (ip: string) => login(loginRequest('Pemilik@Contoh.Test ', ENV.URUS_CHAT_OWNER_PASSWORD, ip));
const bad = (ip: string) => login(loginRequest(ENV.URUS_CHAT_OWNER_EMAIL, 'salah', ip));

test('login benar memberi cookie httpOnly bertanda tangan; salah ditolak dengan pesan generik', async () => {
  const res = await good('10.0.0.1');
  assert.equal(res.status, 200);
  const header = res.headers.get('set-cookie') ?? '';
  for (const flag of ['HttpOnly', 'SameSite=Lax', 'Path=/', `Max-Age=${SESSION_MAX_AGE_S}`]) assert.ok(header.includes(flag), flag);
  const token = header.split(';')[0].slice(SESSION_COOKIE.length + 1);
  assert.equal(verifySessionToken(token), true);

  const wrongPassword = await bad('10.0.0.2');
  const wrongEmail = await login(loginRequest('lain@contoh.test', ENV.URUS_CHAT_OWNER_PASSWORD, '10.0.0.2'));
  assert.equal(wrongPassword.status, 401);
  assert.equal(wrongPassword.headers.get('set-cookie'), null);
  assert.deepEqual(await wrongPassword.json(), await wrongEmail.json());
});

test('cookie Secure di HTTPS', async () => {
  const req = loginRequest(ENV.URUS_CHAT_OWNER_EMAIL, ENV.URUS_CHAT_OWNER_PASSWORD, '10.0.0.3');
  req.headers.set('x-forwarded-proto', 'https');
  assert.ok((await login(req)).headers.get('set-cookie')?.includes('; Secure'));
});

test('5 gagal per IP lalu 429, termasuk untuk password benar; IP lain tidak terdampak', async () => {
  for (let i = 0; i < 5; i += 1) assert.equal((await bad('10.0.0.4')).status, 401);
  const blocked = await good('10.0.0.4');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await good('10.0.0.5')).status, 200);
  // Entri X-Forwarded-For palsu di depan tidak mengganti identitas.
  assert.equal((await good('1.2.3.4, 10.0.0.4')).status, 429);
});

test('blokir berakhir setelah jendela 15 menit', () => {
  for (let i = 0; i < 5; i += 1) recordFailure('waktu', 1000);
  assert.ok(retryAfter('waktu', 2000) > 0);
  assert.equal(retryAfter('waktu', 1000 + WINDOW_MS), 0);
});

test('env login kosong: tidak ada yang bisa masuk', async () => {
  const email = process.env.URUS_CHAT_OWNER_EMAIL;
  const token = createSessionToken();
  process.env.URUS_CHAT_OWNER_EMAIL = '';
  try {
    assert.equal((await login(loginRequest('', ENV.URUS_CHAT_OWNER_PASSWORD, '10.0.0.6'))).status, 503);
    assert.equal(verifySessionToken(token), false);
  } finally {
    process.env.URUS_CHAT_OWNER_EMAIL = email;
  }
});

test('logout menghapus cookie dan status sesi mengikuti cookie', async () => {
  const out = logout(new Request('http://app.test/api/auth/logout', { method: 'POST' }));
  assert.ok(out.headers.get('set-cookie')?.startsWith(`${SESSION_COOKIE}=; Path=/; Max-Age=0`));
  const status = async (cookie: string) =>
    (await sessionStatus(new Request('http://app.test/api/auth/session', { headers: { cookie } })).json()).authenticated;
  assert.equal(await status(''), false);
  assert.equal(await status(`${SESSION_COOKIE}=${createSessionToken()}`), true);
});

test('proxy: halaman diarahkan ke /login, API 401, aset publik lolos, cookie palsu/kedaluwarsa ditolak', () => {
  const run = (path: string, token?: string) =>
    proxy(new NextRequest(`http://app.test${path}`, token ? { headers: { cookie: `${SESSION_COOKIE}=${token}` } } : {}));
  const expired = createSessionToken(process.env, Date.now() - (SESSION_MAX_AGE_S + 5) * 1000);
  for (const token of [undefined, 'palsu.token', expired]) {
    for (const path of ['/', '/apa-saja', '/mcp-snapshot.json']) {
      const res = run(path, token);
      assert.equal(res.status, 307, path);
      assert.equal(new URL(res.headers.get('location') ?? '').pathname, '/login');
    }
    for (const path of ['/api/data', '/api/mcp/lain', '/api/auth/lain']) assert.equal(run(path, token).status, 401, path);
  }
  for (const path of ['/login', '/manifest.json', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/logo-urus-chat.svg', '/api/mcp', '/api/auth/login', '/uc-worker/api/contacts']) {
    assert.equal(run(path).headers.get('x-middleware-next'), '1', path);
  }
  assert.equal(run('/', createSessionToken()).headers.get('x-middleware-next'), '1');
});

test('MCP: 401 tanpa/salah token, cookie pemilik tidak menggantikan Bearer', async () => {
  const call = (headers: Record<string, string>) =>
    mcpPost(
      new Request('http://app.test/api/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      })
    );
  assert.equal(mcpGet(new Request('http://app.test/api/mcp')).status, 401);
  assert.equal(mcpGet(new Request('http://app.test/api/mcp', { headers: { authorization: `Bearer ${ENV.URUS_CHAT_MCP_TOKEN}` } })).status, 200);
  assert.equal((await call({})).status, 401);
  assert.equal((await call({ authorization: 'Bearer salah' })).status, 401);
  assert.equal((await call({ cookie: `${SESSION_COOKIE}=${createSessionToken()}` })).status, 401);
  assert.equal((await call({ authorization: `Bearer ${ENV.URUS_CHAT_MCP_TOKEN}` })).status, 200);
});

test('MCP membaca snapshot worker dengan secret internal', async () => {
  const server = http.createServer((req, res) => {
    const ok = req.url === '/api/mcp/snapshot' && req.headers[INTERNAL_HEADER] === ENV.URUS_CHAT_INTERNAL_SECRET;
    res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' });
    res.end(JSON.stringify(ok ? { source: 'worker-cpu-box' } : {}));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.URUS_CHAT_WORKER_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  try {
    assert.deepEqual(await loadLiveWorkerSnapshot(), { source: 'worker-cpu-box' });
  } finally {
    delete process.env.URUS_CHAT_WORKER_URL;
    server.close();
  }
});
