import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWaManager, extractIncomingText, resolveIncomingPhone } from './wa-manager.mjs';
import { createStore } from './store.mjs';
import { createAppServer } from './server.mjs';
import { createEnvManager } from './env.mjs';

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
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeoutMs = 1000) {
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
      presence: [],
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
      sendPresenceUpdate: async (jid, state) => {
        sock.presence.push({ jid, state });
      },
      readMessages: async (keys) => {
        sock.reads.push(keys);
      },
      profilePictureUrl: async () => 'https://example.com/profile.jpg',
      fetchMessageHistory: async (count, key, ts) => {
        sock.historyFetches = sock.historyFetches || [];
        sock.historyFetches.push({ count, key, ts });
        return `hist-${sock.historyFetches.length}`;
      },
      sendPeerDataOperationMessage: async (pdo) => {
        sock.peerRequests = sock.peerRequests || [];
        sock.peerRequests.push(pdo);
        return `pdo-${sock.peerRequests.length}`;
      },
      resyncAppState: async () => {
        sock.appStateResyncs = (sock.appStateResyncs || 0) + 1;
      },
      logout: async () => {},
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
      DisconnectReason: {
        loggedOut: 401,
        badSession: 500,
        restartRequired: 515,
        connectionReplaced: 440,
      },
      fetchLatestBaileysVersion: async () => ({ version: [2, 3000, 0] }),
    },
  };
}

const managers = [];

after(async () => {
  for (const manager of managers) {
    await manager.shutdown?.();
  }
});

test('helper mengekstrak teks, media, dan nomor @lid', () => {
  assert.equal(extractIncomingText({ conversation: 'Halo' }), 'Halo');
  assert.equal(extractIncomingText({ imageMessage: { caption: 'Foto produk' } }), 'Foto produk');
  assert.equal(extractIncomingText({ imageMessage: {} }), '[Gambar]');
  assert.equal(
    resolveIncomingPhone({
      key: { remoteJid: '123456789012345@lid', senderPn: '62812999888777@s.whatsapp.net' },
    }),
    '+62812999888777'
  );
});

test('kode 515 restartRequired menyambung ulang dan sesi menjadi connected', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-515-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
    random: () => 0,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  assert.equal(mock.sockets.length, 1);
  mock.sockets[0].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 515 } } },
  });

  await waitFor(() => mock.sockets.length === 2);
  mock.sockets[1].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama', name: 'WhatsApp CS' }])[0].status === 'connected');

  const listed = manager.listSessions([{ id: 'wa-cs-utama', name: 'WhatsApp CS' }])[0];
  assert.equal(listed.status, 'connected');
  assert.equal(listed.phone, '+6281234567890');
  assert.equal(listed.profileName, 'SSCDigital.id');
  assert.equal(listed.profilePicUrl, 'https://example.com/profile.jpg');
  assert.equal(listed.workerPort, 3894);
  assert.ok(listed.connectedSince);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('loggedOut 401 tidak reconnect dan meminta scan QR ulang', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-401-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
    random: () => 0,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');

  mock.sockets[0].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 401 } } },
  });
  await sleep(120);
  assert.equal(mock.sockets.length, 1);
  const listed = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(listed.status, 'disconnected');
  assert.match(listed.lastError || '', /scan QR ulang/i);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('startSession idempoten saat sesi sedang qr/connected', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-idem-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { qr: 'qr-payload-1' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'qr');
  const firstQr = manager.listSessions([{ id: 'wa-cs-utama' }])[0].qrDataUrl;
  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  assert.equal(mock.sockets.length, 1);
  assert.equal(manager.listSessions([{ id: 'wa-cs-utama' }])[0].qrDataUrl, firstQr);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('pesan WA masuk membuat kontak dan percakapan baru', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-in-'));
  const dataFile = path.join(tmpDir, 'store.json');
  const store = createStore({ dataFile });
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: path.join(tmpDir, 'sessions'),
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);

  await manager.startSession(
    { id: 'wa-cs-utama', name: 'WhatsApp CS' },
    {
      onIncomingMessage: (payload) => store.receiveIncomingWaMessage(payload),
    }
  );
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');

  mock.sockets[0].ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628111222333@s.whatsapp.net', id: 'wamid-in-1', fromMe: false },
        pushName: 'Pelanggan Baru',
        message: { conversation: 'Halo, saya mau tanya katalog' },
      },
    ],
  });

  await waitFor(() => store.getState().conversations.length === 1);
  const conv = store.getState().conversations[0];
  const contact = store.getState().contacts.find((c) => c.id === conv.contactId);
  assert.equal(contact.phone, '+628111222333');
  assert.equal(contact.name, 'Pelanggan Baru');
  assert.equal(conv.channelType, 'whatsapp');
  assert.equal(conv.messages[0].text, 'Halo, saya mau tanya katalog');
  assert.equal(conv.messages[0].waMessageId, 'wamid-in-1');

  store.receiveIncomingWaMessage({
    phone: '+628111222333',
    pushName: 'Pelanggan Baru',
    text: 'Halo, saya mau tanya katalog',
    waMessageId: 'wamid-in-1',
  });
  assert.equal(store.getState().conversations[0].messages.length, 1);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('kirim keluar memanggil pengirim Baileys dan mencatat deliveredViaBaileys', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-out-'));
  const dataFile = path.join(tmpDir, 'store.json');
  fs.copyFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'test-fixture-store.json'), dataFile);
  const store = createStore({ dataFile });
  const mock = createMockBaileys();
  const env = createEnvManager({
    geminiEnvPath: path.join(tmpDir, 'gemini.env'),
    channelsSecretPath: path.join(tmpDir, 'channels.json'),
  });
  const app = createAppServer({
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

  const connectRes = await fetch(`${baseUrl}/api/wa/sessions/wa-cs-utama/connect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(connectRes.status, 200);
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => app.waManager.listSessions(store.getState().waSessions)[0].status === 'connected');

  const replyRes = await fetch(`${baseUrl}/api/conversations/conv-1/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Siap kak, katalog segera kami kirim.', isInternal: false }),
  });
  const replyJson = await replyRes.json();
  assert.equal(replyRes.status, 201);
  assert.equal(replyJson.message.deliveredViaBaileys, true);
  assert.equal(mock.sockets[0].sent.length, 1);
  assert.equal(mock.sockets[0].sent[0].jid, '6281234567890@s.whatsapp.net');
  assert.equal(mock.sockets[0].sent[0].content.text, 'Siap kak, katalog segera kami kirim.');

  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
