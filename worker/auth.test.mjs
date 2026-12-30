/** Semua rute data worker wajib sesi pemilik atau secret internal. Tanpa socket WhatsApp. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAppServer } from './server.mjs';
import { createStore } from './store.mjs';
import { createEnvManager } from './env.mjs';
import { loadAuthEnv } from './auth-env.mjs';
import { INTERNAL_HEADER, SESSION_COOKIE, SESSION_MAX_AGE_S, createSessionToken, verifySessionToken } from './session-core.mjs';
import { TEST_AUTH_ENV } from './test-auth.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const secret = { [INTERNAL_HEADER]: TEST_AUTH_ENV.URUS_CHAT_INTERNAL_SECRET };
const cookie = (token = createSessionToken(TEST_AUTH_ENV)) => ({ cookie: `${SESSION_COOKIE}=${token}` });

const ROUTES = [
  'GET /api/bootstrap',
  'GET /api/conversations',
  'GET /api/conversations/conv-1',
  'PATCH /api/conversations/conv-1',
  'POST /api/conversations/conv-1/messages',
  'POST /api/conversations/conv-1/messages/x/retry',
  'POST /api/conversations/conv-1/simulate-incoming',
  'POST /api/conversations/conv-1/ai-suggest',
  'GET /api/mcp/snapshot',
  'GET /api/wa/history-sync',
  'POST /api/wa/history-sync',
  'GET /api/gemini/usage',
  'PUT /api/gemini/billing',
  'POST /api/ai/preview',
  'POST /api/ai/chatbot',
  'GET /api/pipelines',
  'POST /api/pipelines',
  'POST /api/leads',
  'PATCH /api/leads/x',
  'DELETE /api/leads/x',
  'GET /api/contacts/export.csv',
  'POST /api/contacts/import-csv',
  'GET /api/contacts',
  'POST /api/contacts',
  'PATCH /api/contacts/x',
  'DELETE /api/contacts/x',
  'GET /api/labels',
  'POST /api/labels',
  'PATCH /api/labels/x',
  'DELETE /api/labels/x',
  'GET /api/campaigns',
  'POST /api/campaigns',
  'POST /api/campaigns/x/execute',
  'DELETE /api/campaigns/x',
  'GET /api/automations/auto-response',
  'PUT /api/automations/auto-response',
  'GET /api/automations/messages',
  'POST /api/automations/messages',
  'PATCH /api/automations/messages/x',
  'DELETE /api/automations/messages/x',
  'GET /api/automations/chatbots',
  'POST /api/automations/chatbots',
  'PATCH /api/automations/chatbots/x',
  'DELETE /api/automations/chatbots/x',
  'GET /api/templates/quick-replies',
  'POST /api/templates/quick-replies',
  'PATCH /api/templates/quick-replies/x',
  'DELETE /api/templates/quick-replies/x',
  'GET /api/templates/whatsapp',
  'POST /api/templates/whatsapp',
  'DELETE /api/templates/whatsapp/x',
  'GET /api/templates/interactive',
  'POST /api/templates/interactive',
  'DELETE /api/templates/interactive/x',
  'GET /api/channels',
  'PUT /api/channels/credentials/webchat',
  'PUT /api/settings/ai',
  'GET /api/wa/sessions',
  'POST /api/wa/sessions',
  'POST /api/wa/sessions/wa-cs-utama/connect',
  'POST /api/wa/sessions/wa-cs-utama/disconnect',
  'DELETE /api/wa/sessions/x',
  'GET /api/reports',
  'GET /api/tidak-ada',
];

const waStub = {
  syncFromStoreSessions() {},
  listSessions: (list) => list,
  async startSession(session) { return session; },
  async disconnectSession(id) { return { id }; },
};

let dir;
const servers = [];

async function start(authEnv) {
  const dataFile = path.join(dir, `store-${servers.length}.json`);
  fs.copyFileSync(path.join(here, 'test-fixture-store.json'), dataFile);
  const app = createAppServer({
    authEnv,
    env: createEnvManager({ geminiEnvPath: path.join(dir, 'none.env'), channelsSecretPath: path.join(dir, 'channels.json') }),
    store: createStore({ dataFile }),
    waManager: waStub,
    aiEngine: { generateReplySuggestion: async () => ({}), generatePreviewReply: async () => ({}) },
    usagePath: path.join(dir, 'usage.json'),
    metaPath: path.join(dir, 'meta.json'),
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  servers.push(app.server);
  return { ...app, dataFile, base: `http://127.0.0.1:${app.server.address().port}` };
}

function call(base, route, headers = {}) {
  const [method, url] = route.split(' ');
  const hasBody = method === 'POST' || method === 'PUT' || method === 'PATCH';
  return fetch(base + url, {
    method,
    headers: { ...(hasBody ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: hasBody ? '{}' : undefined,
  });
}

/** fetch() tidak mengizinkan header Host/Sec-* diatur bebas. */
function rawStatus(base, url, headers, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(base + url, { method, headers }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', reject);
    req.end(method === 'GET' ? undefined : '{}');
  });
}

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-chat-auth-'));
});
after(async () => {
  for (const server of servers) await new Promise((resolve) => server.close(resolve));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('setiap rute menolak tanpa auth, cookie palsu/kedaluwarsa, dan secret salah', async () => {
  const { base, dataFile } = await start(TEST_AUTH_ENV);
  const original = fs.readFileSync(dataFile, 'utf8');
  const expired = createSessionToken(TEST_AUTH_ENV, Date.now() - (SESSION_MAX_AGE_S + 5) * 1000);
  const forged = createSessionToken({ ...TEST_AUTH_ENV, URUS_CHAT_SESSION_SECRET: 'x'.repeat(40) });
  const attempts = [{}, cookie(expired), cookie(forged), cookie('abc.def'), { [INTERNAL_HEADER]: 'salah' }];
  for (const route of ROUTES) {
    for (const headers of attempts) {
      const res = await call(base, route, headers);
      assert.equal(res.status, 401, route);
      assert.deepEqual(Object.keys(await res.json()), ['error'], route);
    }
  }
  assert.equal(fs.readFileSync(dataFile, 'utf8'), original, 'tidak ada data yang berubah');
});

test('setiap rute menerima cookie sah dan secret internal', async () => {
  for (const headers of [cookie(), secret]) {
    const { base } = await start(TEST_AUTH_ENV);
    for (const route of ROUTES) {
      // Pemulihan riwayat butuh recoverHistory; cukup dicek tidak ditolak.
      const res = await call(base, route, headers);
      assert.ok(![401, 403].includes(res.status), `${route} -> ${res.status}`);
      await res.arrayBuffer();
    }
  }
});

test('tanpa env login semua ditolak, /health tetap hanya status', async () => {
  const { base } = await start({});
  for (const headers of [{}, cookie(), secret, { [INTERNAL_HEADER]: '' }]) {
    assert.equal((await call(base, 'GET /api/bootstrap', headers)).status, 401);
  }
  const health = await call(base, 'GET /health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, status: 'ok' });
});

test('snapshot MCP: lokal dengan secret 200, lewat proxy 403, header X-Forwarded tidak memberi akses', async () => {
  const { base } = await start(TEST_AUTH_ENV);
  const ok = await call(base, 'GET /api/mcp/snapshot', secret);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).source, 'worker-cpu-box');
  for (const headers of [{}, secret, cookie()]) {
    assert.equal((await call(base, 'GET /api/mcp/snapshot', { ...headers, 'x-forwarded-for': '127.0.0.1' })).status, 403);
  }
  assert.equal((await call(base, 'GET /api/bootstrap', { 'x-forwarded-for': '127.0.0.1' })).status, 401);
});

test('CORS hanya untuk origin terdaftar dan tulis lintas situs ditolak', async () => {
  const { base } = await start(TEST_AUTH_ENV);
  const evil = await call(base, 'GET /api/contacts', { ...cookie(), origin: 'https://jahat.example' });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  assert.equal(evil.headers.get('access-control-allow-credentials'), null);
  const local = await call(base, 'GET /api/contacts', { ...cookie(), origin: 'http://localhost:3000' });
  assert.equal(local.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  assert.equal(local.headers.get('access-control-allow-credentials'), 'true');

  const write = (headers) => rawStatus(base, '/api/labels', { ...cookie(), ...headers }, 'POST');
  assert.equal(await write({ origin: 'https://jahat.example' }), 401);
  assert.equal(await write({ origin: 'https://uruschat.online', host: 'uruschat.online' }), 201);
  assert.equal(await write({ origin: 'https://uruschat.online', 'sec-fetch-site': 'same-origin' }), 201);
});

test('token sesi: sah, diubah, kedaluwarsa, ganti password, env tidak lengkap', () => {
  const token = createSessionToken(TEST_AUTH_ENV);
  assert.equal(verifySessionToken(token, TEST_AUTH_ENV), true);
  assert.equal(verifySessionToken(`x${token}`, TEST_AUTH_ENV), false);
  assert.equal(verifySessionToken(token, TEST_AUTH_ENV, Date.now() + (SESSION_MAX_AGE_S + 1) * 1000), false);
  assert.equal(verifySessionToken(token, { ...TEST_AUTH_ENV, URUS_CHAT_OWNER_PASSWORD: 'baru' }), false);
  assert.equal(verifySessionToken(token, { ...TEST_AUTH_ENV, URUS_CHAT_OWNER_EMAIL: '' }), false);
  assert.throws(() => createSessionToken({}));
});

test('modul sesi web dan worker identik', () => {
  const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(read(path.join(here, '..', 'app', 'src', 'lib', 'session-core.mjs')), read(path.join(here, 'session-core.mjs')));
});

test('loadAuthEnv membaca file, tidak menimpa env proses, dan mengabaikan kunci lain', () => {
  const file = path.join(dir, 'auth.env');
  fs.writeFileSync(file, 'URUS_CHAT_OWNER_EMAIL=a@contoh.test\nURUS_CHAT_OWNER_PASSWORD="p\\$q"\nLAIN=1\n', 'utf8');
  assert.deepEqual(loadAuthEnv({}, [path.join(dir, 'tidak-ada'), file]), {
    URUS_CHAT_OWNER_EMAIL: 'a@contoh.test',
    URUS_CHAT_OWNER_PASSWORD: 'p$q',
  });
  assert.equal(loadAuthEnv({ URUS_CHAT_OWNER_EMAIL: 'tetap' }, [file]).URUS_CHAT_OWNER_EMAIL, 'tetap');
});
