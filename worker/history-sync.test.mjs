import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createWaManager } from './wa-manager.mjs';
import { createStore } from './store.mjs';
import { createAppServer } from './server.mjs';
import { TEST_AUTH_ENV, authFetch as fetch } from './test-auth.mjs';
import { createEnvManager } from './env.mjs';
import { extractIncomingText } from './wa-manager.mjs';
import { fileURLToPath } from 'node:url';

const FAST_TIMING = {
  restartDelayMs: 25,
  reconnectBaseMs: 40,
  reconnectMaxMs: 80,
  reconnectJitterMs: 0,
  replacedDelayMs: 70,
  sendGapMinMs: 0,
  sendGapMaxMs: 0,
  readDelayMinMs: 0,
  readDelayMaxMs: 0,
  retryDelaysMs: [5, 5, 5],
  watchdogIntervalMs: 10_000,
  idleUnavailableMs: 60_000,
  historyRecoverDelayMs: 0,
  historyStableDelayMs: 0,
  historyChatGapMs: 0,
  historyConversationFetchLimit: 80,
  historyContactFetchLimit: 20,
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeoutMs = 1500) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await sleep(15);
  }
  throw new Error('Timeout menunggu kondisi tes');
}

function createMockBaileys() {
  const sockets = [];
  function makeWASocket() {
    const handlers = new Map();
    const sock = {
      user: { id: '6281234567890:0@s.whatsapp.net', name: 'SSCDigital.id' },
      ws: { readyState: 1 },
      sent: [],
      reads: [],
      historyFetches: [],
      ev: {
        on(event, fn) {
          const list = handlers.get(event) || [];
          list.push(fn);
          handlers.set(event, list);
        },
        emit(event, payload) {
          for (const fn of handlers.get(event) || []) {
            void fn(payload);
          }
        },
      },
      sendMessage: async (jid, content) => {
        sock.sent.push({ jid, content });
        return { key: { id: `out-${sock.sent.length}` } };
      },
      sendPresenceUpdate: async () => {},
      readMessages: async (keys) => {
        sock.reads.push(keys);
      },
      profilePictureUrl: async () => null,
      fetchMessageHistory: async (count, key, ts) => {
        sock.historyFetches.push({ count, key, ts });
        return `hist-${sock.historyFetches.length}`;
      },
      sendPeerDataOperationMessage: async (pdo) => {
        sock.peerRequests = sock.peerRequests || [];
        sock.peerRequests.push(pdo);
        return `pdo-${sock.peerRequests.length}`;
      },
      resyncAppState: async () => {},
      logout: async () => {
        sock.loggedOut = true;
      },
      end: () => {
        sock.ws.readyState = 3;
      },
    };
    sockets.push(sock);
    return sock;
  }
  return {
    sockets,
    module: {
      default: makeWASocket,
      makeWASocket,
      useMultiFileAuthState: async () => ({
        state: { creds: { me: { id: '6281234567890:0@s.whatsapp.net', name: 'SSCDigital.id' } }, keys: {} },
        saveCreds: async () => {},
      }),
      DisconnectReason: { loggedOut: 401, badSession: 500, restartRequired: 515, connectionReplaced: 440 },
      fetchLatestBaileysVersion: async () => ({ version: [2, 3000, 0] }),
      proto: {
        Message: {
          PeerDataOperationRequestType: {
            FULL_HISTORY_SYNC_ON_DEMAND: 6,
          },
        },
      },
    },
  };
}

const managers = [];
after(async () => {
  for (const manager of managers) {
    await manager.shutdown?.();
  }
});

function handlersFor(store) {
  return {
    onIncomingMessage: (payload) => store.receiveIncomingWaMessage(payload),
    onHistorySync: (payload) =>
      store.ingestMessagingHistory(payload.sessionId, { ...payload, extractText: extractIncomingText }),
    onChats: ({ sessionId, chats }) =>
      store.ingestMessagingHistory(sessionId, { chats, contacts: [], messages: [], extractText: extractIncomingText }),
    onContacts: ({ sessionId, contacts }) =>
      store.ingestMessagingHistory(sessionId, { chats: [], contacts, messages: [], extractText: extractIncomingText }),
    onPhoneShare: (share) => store.applyPhoneNumberShare(share),
    listHistoryChats: (sessionId) => store.listHistoryChats(sessionId),
    isHistoryStoreEmpty: (sessionId) => store.isHistoryStoreEmpty(sessionId),
    getHistorySyncStatus: (sessionId) => store.getHistorySyncStatus(sessionId),
    onHistoryStatus: (patch) => store.setHistorySyncStatus(patch.sessionId, patch),
  };
}

test('riwayat, fromMe, lid, dan append tersimpan tanpa auto-reply atau tandai baca massal', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.upsertChatbot({
    name: 'Bot uji',
    isActive: true,
    triggers: [{ type: 'chat-in', keywords: [], matchMode: 'contains' }],
    actions: [{ type: 'send-text', value: 'BALAS OTOMATIS' }],
  });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');

  mock.sockets[0].ev.emit('contacts.upsert', [
    { id: '555001@lid', lid: '555001@lid', notify: 'Pelanggan Lid' },
  ]);
  mock.sockets[0].ev.emit('chats.phoneNumberShare', { lid: '555001@lid', jid: '628111000111@s.whatsapp.net' });
  mock.sockets[0].ev.emit('messaging-history.set', {
    chats: [{ id: '628111000111@s.whatsapp.net', name: 'Pelanggan Lid', unreadCount: 1, conversationTimestamp: 1798000000 }],
    contacts: [{ id: '628111000111@s.whatsapp.net', jid: '628111000111@s.whatsapp.net', lid: '555001@lid', name: 'Pelanggan Lid' }],
    messages: [
      {
        key: { remoteJid: '555001@lid', id: 'hist-1', fromMe: false, senderPn: '628111000111@s.whatsapp.net' },
        pushName: 'Pelanggan Lid',
        messageTimestamp: 1798000000,
        message: { conversation: 'Pesan lama pelanggan' },
      },
      {
        key: { remoteJid: '628111000111@s.whatsapp.net', id: 'hist-2', fromMe: true },
        messageTimestamp: 1798000100,
        message: { conversation: 'Balasan dari HP' },
      },
      {
        key: { remoteJid: 'status@broadcast', id: 'hist-status', fromMe: false },
        messageTimestamp: 1798000200,
        message: { conversation: 'status' },
      },
    ],
  });

  await waitFor(() => store.getState().conversations.length === 1);
  const conv = store.getState().conversations[0];
  assert.equal(store.getState().contacts.length, 1);
  assert.equal(store.getState().contacts[0].phone, '+628111000111');
  assert.equal(conv.messages.length, 2);
  assert.equal(conv.messages[0].text, 'Pesan lama pelanggan');
  assert.equal(conv.messages[0].senderType, 'customer');
  assert.equal(conv.messages[1].senderType, 'agent');
  assert.equal(conv.messages[1].text, 'Balasan dari HP');
  assert.equal(conv.messages.some((m) => m.text === 'BALAS OTOMATIS'), false);
  assert.equal(mock.sockets[0].reads.length, 0);
  assert.equal(new Date(conv.messages[0].createdAt).getTime(), 1798000000 * 1000);

  mock.sockets[0].ev.emit('messages.upsert', {
    type: 'append',
    messages: [
      {
        key: { remoteJid: '628111000111@s.whatsapp.net', id: 'hist-1', fromMe: false },
        messageTimestamp: 1798000000,
        message: { conversation: 'Pesan lama pelanggan' },
      },
    ],
  });
  await sleep(40);
  assert.equal(store.getState().conversations[0].messages.length, 2);

  const reloaded = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  assert.equal(reloaded.getState().conversations[0].messages.length, 2);
  assert.equal(reloaded.getState().contacts.length, 1);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('pesan lama tidak menimpa status pesan baru dan fromMe menandai sudah dibalas', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-order-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.receiveIncomingWaMessage({
    sessionId: 'wa-cs-utama',
    phone: '+628111000222',
    remoteJid: '628111000222@s.whatsapp.net',
    pushName: 'Baru',
    text: 'Pesan baru',
    waMessageId: 'new-1',
    timestamp: '2026-12-29T02:00:00.000Z',
    fromMe: false,
  });
  const convId = store.getState().conversations[0].id;
  assert.equal(store.getState().conversations[0].unreadCount, 1);
  store.receiveIncomingWaMessage({
    sessionId: 'wa-cs-utama',
    phone: '+628111000222',
    remoteJid: '628111000222@s.whatsapp.net',
    text: 'Pesan lama',
    waMessageId: 'old-1',
    timestamp: '2026-12-20T02:00:00.000Z',
    fromMe: false,
    fromHistory: true,
    source: 'history',
  });
  let conv = store.getState().conversations.find((c) => c.id === convId);
  assert.equal(conv.lastMessageAt, '2026-12-29T02:00:00.000Z');
  assert.equal(conv.unreadCount, 1);
  assert.equal(conv.messages[0].text, 'Pesan lama');
  assert.equal(conv.messages[1].text, 'Pesan baru');

  store.receiveIncomingWaMessage({
    sessionId: 'wa-cs-utama',
    phone: '+628111000222',
    remoteJid: '628111000222@s.whatsapp.net',
    text: 'Sudah saya balas dari HP',
    waMessageId: 'hp-1',
    timestamp: '2026-12-29T02:01:00.000Z',
    fromMe: true,
  });
  conv = store.getState().conversations.find((c) => c.id === convId);
  const last = [...conv.messages].reverse().find((m) => !m.isInternal);
  assert.equal(last.senderType, 'agent');
  assert.equal(conv.unreadCount, 0);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('pesan lid dan nomor yang sama tidak dobel', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-dedup-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.receiveIncomingWaMessage({
    sessionId: 'wa-cs-utama',
    phone: '',
    lid: '555009@lid',
    remoteJid: '555009@lid',
    pushName: 'Lid',
    text: 'Halo',
    waMessageId: 'same-1',
    timestamp: '2026-12-28T02:00:00.000Z',
    fromHistory: true,
  });
  store.applyPhoneNumberShare({ lid: '555009@lid', jid: '628111000999@s.whatsapp.net' });
  store.receiveIncomingWaMessage({
    sessionId: 'wa-cs-utama',
    phone: '+628111000999',
    lid: '555009@lid',
    waJid: '628111000999@s.whatsapp.net',
    remoteJid: '628111000999@s.whatsapp.net',
    text: 'Halo',
    waMessageId: 'same-1',
    timestamp: '2026-12-28T02:00:00.000Z',
    fromHistory: true,
  });
  assert.equal(store.getState().conversations.length, 1);
  assert.equal(store.getState().conversations[0].messages.length, 1);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('pemulihan on-demand memakai kontak bila daftar chat masih kosong', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-contact-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.upsertWaContact({
    remoteJid: '628111000555@s.whatsapp.net',
    waJid: '628111000555@s.whatsapp.net',
    phone: '+628111000555',
    name: 'Kontak Lama',
  });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => (mock.sockets[0].historyFetches || []).some((item) => item.key.remoteJid === '628111000555@s.whatsapp.net'));
  assert.equal(mock.sockets.length, 1);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('pemulihan on-demand memakai sesi yang ada tanpa logout', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-recover-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.ingestMessagingHistory('wa-cs-utama', {
    chats: [{ id: '628111000333@s.whatsapp.net', name: 'Chat Lama' }],
    contacts: [],
    messages: [],
    extractText: extractIncomingText,
  });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => (mock.sockets[0].historyFetches || []).length >= 1);
  assert.equal(mock.sockets[0].historyFetches[0].key.remoteJid, '628111000333@s.whatsapp.net');
  assert.equal(mock.sockets.length, 1);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('balasan web dikirim lewat perangkat percakapan, bukan sesi lain', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-send-'));
  const dataFile = path.join(tmpDir, 'store.json');
  const store = createStore({ dataFile });
  store.addWaSession({ id: 'wa-cs-dua', name: 'WhatsApp CS 2', phone: '' });
  store.receiveIncomingWaMessage({
    sessionId: 'wa-cs-dua',
    phone: '+628111000444',
    remoteJid: '628111000444@s.whatsapp.net',
    pushName: 'Pelanggan Dua',
    text: 'Halo dari perangkat dua',
    waMessageId: 'in-dua-1',
    timestamp: new Date().toISOString(),
  });
  const convId = store.getState().conversations[0].id;
  const mock = createMockBaileys();
  const env = createEnvManager({
    geminiEnvPath: path.join(tmpDir, 'gemini.env'),
    channelsSecretPath: path.join(tmpDir, 'channels.json'),
  });
  const app = createAppServer({ authEnv: TEST_AUTH_ENV,
    port: 0,
    env,
    store,
    waOptions: {
      sessionsDir: path.join(tmpDir, 'sessions'),
      loadBaileys: async () => mock.module,
      timing: FAST_TIMING,
    },
    usagePath: path.join(tmpDir, 'usage.json'),
    metaPath: path.join(tmpDir, 'meta.json'),
  });
  managers.push(app.waManager);
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const addr = app.server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  await fetch(`${baseUrl}/api/wa/sessions/wa-cs-utama/connect`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await fetch(`${baseUrl}/api/wa/sessions/wa-cs-dua/connect`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  mock.sockets[1].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => app.waManager.listSessions(store.getState().waSessions).filter((s) => s.status === 'connected').length === 2);

  const replyRes = await fetch(`${baseUrl}/api/conversations/${convId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Balasan perangkat dua', isInternal: false }),
  });
  const replyJson = await replyRes.json();
  assert.equal(replyRes.status, 201);
  assert.equal(replyJson.message.deliveredViaBaileys, true);
  assert.equal(mock.sockets[0].sent.length, 0);
  assert.equal(mock.sockets[1].sent.length, 1);
  assert.equal(mock.sockets[1].sent[0].content.text, 'Balasan perangkat dua');

  const syncRes = await fetch(`${baseUrl}/api/wa/history-sync`);
  const syncJson = await syncRes.json();
  assert.equal(syncRes.status, 200);
  assert.ok(syncJson.counts.conversations >= 1);

  const snapRes = await fetch(`${baseUrl}/api/mcp/snapshot`);
  const snapJson = await snapRes.json();
  assert.equal(snapRes.status, 200);
  assert.equal(snapJson.source, 'worker-cpu-box');
  assert.ok(Array.isArray(snapJson.conversations));
  assert.equal(JSON.stringify(snapJson).includes('Balasan perangkat dua'), false);

  const proxiedSnap = await fetch(`${baseUrl}/api/mcp/snapshot`, {
    headers: { 'x-forwarded-for': '203.0.113.10' },
  });
  assert.equal(proxiedSnap.status, 403);

  const proxiedPost = await fetch(`${baseUrl}/api/wa/history-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', via: '1.1 caddy' },
    body: '{}',
  });
  assert.equal(proxiedPost.status, 403);

  const originPost = await fetch(`${baseUrl}/api/wa/history-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://urus-chat.example' },
    body: '{}',
  });
  assert.equal(originPost.status, 403);

  const localPost = await fetch(`${baseUrl}/api/wa/history-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(localPost.status, 202);

  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('worker mandiri: snapshot MCP tidak mengimpor file di luar folder worker', () => {
  const workerDir = path.dirname(fileURLToPath(import.meta.url));
  const files = fs.readdirSync(workerDir).filter((name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs'));
  for (const name of files) {
    const text = fs.readFileSync(path.join(workerDir, name), 'utf8');
    assert.equal(/from\s+['"]\.\.\//.test(text), false, `${name} mengimpor di luar worker/`);
    assert.equal(/import\(\s*['"]\.\.\//.test(text), false, `${name} mengimpor dinamis di luar worker/`);
  }
});

test('pemulihan on-demand mengutamakan percakapan dan membatasi kontak tanpa chat', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-limit-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.ingestMessagingHistory('wa-cs-utama', {
    chats: [{ id: '628111000777@s.whatsapp.net', name: 'Chat Ada' }],
    contacts: [],
    messages: [],
    extractText: extractIncomingText,
  });
  for (let i = 0; i < 40; i += 1) {
    const phone = `62811100${String(1000 + i)}`;
    store.upsertWaContact({
      remoteJid: `${phone}@s.whatsapp.net`,
      waJid: `${phone}@s.whatsapp.net`,
      phone: `+${phone}`,
      name: `Kontak ${i}`,
    });
  }
  const listed = store.listHistoryChats('wa-cs-utama');
  assert.ok(listed.some((row) => row.kind === 'conversation'));
  assert.ok(listed.filter((row) => row.kind === 'contact').length >= 40);

  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: { ...FAST_TIMING, historyContactFetchLimit: 3, historyConversationFetchLimit: 10 },
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => (mock.sockets[0].historyFetches || []).some((item) => item.key.remoteJid === '628111000777@s.whatsapp.net'));
  await sleep(80);
  const fetches = mock.sockets[0].historyFetches || [];
  const contactFetches = fetches.filter((item) => item.key.remoteJid !== '628111000777@s.whatsapp.net');
  assert.ok(fetches.some((item) => item.key.remoteJid === '628111000777@s.whatsapp.net'));
  assert.ok(contactFetches.length <= 3);
  assert.ok(fetches.length <= 4);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('store kosong meminta riwayat penuh sekali ke HP sendiri, reconnect tidak mengulang', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-full-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => (mock.sockets[0].peerRequests || []).length === 1);
  const request = mock.sockets[0].peerRequests[0];
  assert.equal(request.peerDataOperationRequestType, 6);
  assert.equal(request.fullHistorySyncOnDemandRequest.historySyncConfig.fullSyncDaysLimit, 30);
  assert.equal(request.fullHistorySyncOnDemandRequest.historySyncConfig.recentSyncDaysLimit, 30);
  assert.ok(request.fullHistorySyncOnDemandRequest.requestMetadata.requestId);
  assert.equal(mock.sockets[0].sent.length, 0);
  assert.equal(store.getHistorySyncStatus('wa-cs-utama').fullHistoryRequestStatus, 'sent');

  mock.sockets[0].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 428 } } },
  });
  await waitFor(() => mock.sockets.length === 2);
  mock.sockets[1].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  await sleep(80);
  const totalRequests = mock.sockets.reduce((sum, sock) => sum + (sock.peerRequests || []).length, 0);
  assert.equal(totalRequests, 1);
  assert.equal(mock.sockets[1].sent.length, 0);
  assert.equal(manager.listSessions([{ id: 'wa-cs-utama' }])[0].status, 'connected');
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('store berisi data tidak meminta riwayat penuh', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-full-skip-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.ingestMessagingHistory('wa-cs-utama', {
    chats: [{ id: '628111000888@s.whatsapp.net', name: 'Sudah Ada' }],
    contacts: [],
    messages: [],
    extractText: extractIncomingText,
  });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => (mock.sockets[0].historyFetches || []).length >= 1);
  await sleep(40);
  assert.equal((mock.sockets[0].peerRequests || []).length, 0);
  assert.equal(mock.sockets[0].sent.length, 0);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('gagal minta riwayat penuh tidak memutus sesi', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-full-err-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].sendPeerDataOperationMessage = async () => {
    const err = new Error('phone-offline for 6281234567890@s.whatsapp.net token=abc');
    err.name = 'Boom';
    err.output = { statusCode: 428 };
    throw err;
  };
  const logs = [];
  const originalLog = console.log;
  console.log = (...args) => {
    logs.push(args.map(String).join(' '));
  };
  try {
    mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
    await waitFor(() => store.getHistorySyncStatus('wa-cs-utama')?.fullHistoryRequestStatus === 'error');
  } finally {
    console.log = originalLog;
  }
  const status = store.getHistorySyncStatus('wa-cs-utama');
  assert.equal(status.fullHistoryRequestStage, 'send');
  assert.equal(status.fullHistoryErrorName, 'Boom');
  assert.equal(status.fullHistoryErrorCode, 428);
  assert.equal(String(status.fullHistoryErrorMessage).includes('6281234567890'), false);
  assert.equal(String(status.fullHistoryErrorMessage).includes('abc'), false);
  assert.equal(manager.listSessions([{ id: 'wa-cs-utama' }])[0].status, 'connected');
  assert.equal(mock.sockets[0].loggedOut, undefined);
  assert.equal(mock.sockets[0].sent.length, 0);
  const errorLog = logs.find((line) => line.includes('full-history-request') && line.includes('status=error'));
  assert.ok(errorLog);
  assert.equal(errorLog.includes('stage=send'), true);
  assert.equal(errorLog.includes('name=Boom'), true);
  assert.equal(errorLog.includes('code=428'), true);
  assert.equal(errorLog.includes('6281234567890'), false);
  assert.equal(errorLog.includes('token=abc'), false);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('sesi yang sebelumnya gagal mencoba ulang sekali setelah marker versi baru', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-full-retry-'));
  const sessionsDir = path.join(tmpDir, 'sessions');
  const sessionDir = path.join(sessionsDir, 'wa-cs-utama');
  fs.mkdirSync(sessionDir, { recursive: true });
  fs.writeFileSync(
    path.join(sessionDir, 'urus-meta.json'),
    JSON.stringify({
      fullHistoryRequestedAt: '2026-12-29T01:00:00.000Z',
      fullHistoryRequestStatus: 'error',
    }),
    'utf8'
  );
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.setHistorySyncStatus('wa-cs-utama', {
    fullHistoryRequestedAt: '2026-12-29T01:00:00.000Z',
    fullHistoryRequestStatus: 'error',
  });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => (mock.sockets[0].peerRequests || []).length === 1);
  assert.equal(store.getHistorySyncStatus('wa-cs-utama').fullHistoryRequestStatus, 'sent');
  assert.equal(store.getHistorySyncStatus('wa-cs-utama').fullHistoryRequestVersion, 2);
  const meta = JSON.parse(fs.readFileSync(path.join(sessionDir, 'urus-meta.json'), 'utf8'));
  assert.equal(meta.fullHistoryRequestVersion, 2);
  assert.equal(meta.fullHistoryRequestStatus, 'sent');

  mock.sockets[0].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 428 } } },
  });
  await waitFor(() => mock.sockets.length === 2);
  mock.sockets[1].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  await sleep(80);
  const totalRequests = mock.sockets.reduce((sum, sock) => sum + (sock.peerRequests || []).length, 0);
  assert.equal(totalRequests, 1);
  assert.equal(mock.sockets[1].sent.length, 0);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('permintaan penuh ke HP sendiri mengenkripsi protocolMessage tanpa deviceSentMessage', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-full-raw-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  const sock = mock.sockets[0];
  sock.peerRequests = [];
  sock.rawPeer = [];
  sock.createParticipantNodes = async (jids, message) => {
    sock.rawPeer.push({ jids, message });
    return {
      nodes: [{ content: [{ tag: 'enc', attrs: { type: 'msg' }, content: 'cipher' }] }],
      shouldIncludeDeviceIdentity: false,
    };
  };
  sock.sendNode = async (stanza) => {
    sock.rawStanzas = sock.rawStanzas || [];
    sock.rawStanzas.push(stanza);
  };
  sock.sendPeerDataOperationMessage = async () => {
    throw new Error('wrapped-peer-should-not-run');
  };
  sock.ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => (sock.rawStanzas || []).length === 1);
  assert.equal(sock.rawPeer.length, 1);
  assert.equal(sock.rawPeer[0].jids[0], '6281234567890@s.whatsapp.net');
  assert.equal(sock.rawPeer[0].message.protocolMessage.type, 16);
  assert.equal(sock.rawPeer[0].message.deviceSentMessage, undefined);
  assert.equal(sock.rawPeer[0].message.protocolMessage.peerDataOperationRequestMessage.peerDataOperationRequestType, 6);
  assert.equal(sock.rawStanzas[0].attrs.to, '6281234567890@s.whatsapp.net');
  assert.equal(sock.rawStanzas[0].attrs.category, 'peer');
  assert.equal(sock.sent.length, 0);
  assert.equal(store.getHistorySyncStatus('wa-cs-utama').fullHistoryRequestStatus, 'sent');
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('gagal persist setelah kirim tidak menandai permintaan sebagai error kirim', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-full-persist-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  const handlers = handlersFor(store);
  handlers.onHistoryStatus = async (patch) => {
    if (patch.fullHistoryRequestStatus === 'sent') {
      throw new Error('store-write-failed');
    }
    store.setHistorySyncStatus(patch.sessionId, patch);
  };
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlers);
  const logs = [];
  const originalLog = console.log;
  console.log = (...args) => {
    logs.push(args.map(String).join(' '));
  };
  try {
    mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
    await waitFor(() => (mock.sockets[0].peerRequests || []).length === 1);
    await waitFor(() => logs.some((line) => line.includes('stage=persist')));
  } finally {
    console.log = originalLog;
  }
  const meta = JSON.parse(fs.readFileSync(path.join(tmpDir, 'sessions', 'wa-cs-utama', 'urus-meta.json'), 'utf8'));
  assert.equal(meta.fullHistoryRequestStatus, 'sent');
  assert.equal(meta.fullHistoryRequestVersion, 2);
  assert.equal(manager.listSessions([{ id: 'wa-cs-utama' }])[0].status, 'connected');
  assert.equal(mock.sockets[0].sent.length, 0);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('lidPnMappings menggabungkan kontak lid dan nomor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-map-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  store.ingestMessagingHistory('wa-cs-utama', {
    lidPnMappings: [{ lidJid: '555777@lid', pnJid: '628111000777@s.whatsapp.net' }],
    contacts: [
      { id: '555777@lid', lid: '555777@lid', notify: 'Pelanggan Map' },
      { id: '628111000777@s.whatsapp.net', jid: '628111000777@s.whatsapp.net', name: 'Pelanggan Map' },
    ],
    chats: [{ id: '555777@lid', name: 'Pelanggan Map' }],
    messages: [
      {
        key: { remoteJid: '555777@lid', id: 'map-1', fromMe: false },
        pushName: 'Pelanggan Map',
        messageTimestamp: 1798000000,
        message: { conversation: 'Dari lid' },
      },
      {
        key: { remoteJid: '628111000777@s.whatsapp.net', id: 'map-2', fromMe: false },
        pushName: 'Pelanggan Map',
        messageTimestamp: 1798000100,
        message: { conversation: 'Dari nomor' },
      },
    ],
    extractText: extractIncomingText,
  });
  assert.equal(store.getState().contacts.length, 1);
  assert.equal(store.getState().contacts[0].phone, '+628111000777');
  assert.equal(store.getState().conversations.length, 1);
  assert.equal(store.getState().conversations[0].messages.length, 2);

  store.ingestMessagingHistory('wa-cs-utama', {
    phoneNumberToLidMappings: [{ lidJid: '555777@lid', pnJid: '628111000777@s.whatsapp.net' }],
    contacts: [],
    chats: [],
    messages: [],
    extractText: extractIncomingText,
  });
  assert.equal(store.getState().contacts.length, 1);
  assert.equal(store.getState().conversations.length, 1);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('pesan pertama chat baru meminta riwayat on-demand sekali', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-hist-first-'));
  const store = createStore({ dataFile: path.join(tmpDir, 'store.json') });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' }, handlersFor(store));
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  await waitFor(() => (mock.sockets[0].peerRequests || []).length === 1);

  mock.sockets[0].ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628111000121@s.whatsapp.net', id: 'live-1', fromMe: false },
        pushName: 'Chat Baru',
        messageTimestamp: Math.floor(Date.now() / 1000),
        message: { conversation: 'Pesan pertama' },
      },
    ],
  });
  await waitFor(() =>
    (mock.sockets[0].historyFetches || []).some((item) => item.key.remoteJid === '628111000121@s.whatsapp.net')
  );
  const firstFetches = (mock.sockets[0].historyFetches || []).filter(
    (item) => item.key.remoteJid === '628111000121@s.whatsapp.net'
  );
  assert.equal(firstFetches.length, 1);
  assert.equal(firstFetches[0].key.id, 'live-1');

  mock.sockets[0].ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628111000121@s.whatsapp.net', id: 'live-2', fromMe: false },
        pushName: 'Chat Baru',
        messageTimestamp: Math.floor(Date.now() / 1000),
        message: { conversation: 'Pesan kedua' },
      },
    ],
  });
  await sleep(60);
  const secondFetches = (mock.sockets[0].historyFetches || []).filter(
    (item) => item.key.remoteJid === '628111000121@s.whatsapp.net'
  );
  assert.equal(secondFetches.length, 1);
  assert.equal(store.getState().conversations[0].messages.length, 2);
  assert.equal(mock.sockets[0].sent.length, 0);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
