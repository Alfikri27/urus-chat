import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createWaManager,
  describeDisconnectReason,
  extractIncomingText,
  parseDisconnectCode,
  resolveIncomingPhone,
} from './wa-manager.mjs';
import { createStore } from './store.mjs';
import { createAppServer } from './server.mjs';
import { TEST_AUTH_ENV, authFetch as fetch } from './test-auth.mjs';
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

test('kode putus kosong tetap null, bukan 0', () => {
  assert.equal(parseDisconnectCode(null), null);
  assert.equal(parseDisconnectCode(undefined), null);
  assert.equal(parseDisconnectCode(''), null);
  assert.equal(parseDisconnectCode(401), 401);
  assert.equal(describeDisconnectReason(null), 'Koneksi WhatsApp terputus. Menyambung ulang...');
  assert.equal(describeDisconnectReason(undefined), 'Koneksi WhatsApp terputus. Menyambung ulang...');
  assert.equal(describeDisconnectReason(''), 'Koneksi WhatsApp terputus. Menyambung ulang...');
  assert.equal(
    describeDisconnectReason(null, { needsRescan: true }),
    'Sesi WhatsApp perlu dipindai ulang. Silakan scan QR.'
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

test('scan QR setelah logout 401: penutupan 515 menyambung ulang sampai connected', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-401-515-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
    random: () => 0,
  });
  managers.push(manager);
  const view = () => manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  const close = (sock, statusCode) =>
    sock.ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode } } },
    });

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => view().status === 'connected');
  close(mock.sockets[0], 401);
  await waitFor(() => view().status === 'disconnected');

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[1].ev.emit('connection.update', { qr: 'qr-payload-baru' });
  await waitFor(() => view().status === 'qr');
  // Baileys selalu menutup socket dengan 515 sesudah QR berhasil dipindai.
  close(mock.sockets[1], 515);

  await waitFor(() => mock.sockets.length === 3);
  mock.sockets[2].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => view().status === 'connected');
  assert.equal(view().needsRescan, false);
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

test('kode 500 dicoba ulang terbatas sebelum meminta scan QR', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-500-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: { ...FAST_TIMING, badSessionRetryLimit: 2 },
    random: () => 0,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');

  mock.sockets[0].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 500 } } },
  });
  await waitFor(() => mock.sockets.length === 2);
  mock.sockets[1].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 500 } } },
  });
  await waitFor(() => mock.sockets.length === 3);
  mock.sockets[2].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 500 } } },
  });
  await sleep(120);
  assert.equal(mock.sockets.length, 3);
  const listed = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(listed.status, 'disconnected');
  assert.equal(listed.needsRescan, true);
  assert.match(listed.lastError || '', /scan QR ulang/i);
  assert.equal(listed.lastDisconnectCode, 500);
  assert.ok(listed.lastDisconnectAt);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('start gagal menyambung ulang dengan backoff', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-startfail-'));
  const mock = createMockBaileys();
  let loads = 0;
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => {
      loads += 1;
      if (loads === 1) throw new Error('baileys-unavailable');
      return mock.module;
    },
    timing: FAST_TIMING,
    random: () => 0,
  });
  managers.push(manager);

  const first = await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  assert.equal(first.status, 'connecting');
  assert.match(first.lastError || '', /Mencoba lagi/i);
  await waitFor(() => mock.sockets.length === 1);
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('alasan putus dan profil bertahan setelah restart worker dan arsip sesi', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-persist-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  mock.sockets[0].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 401 } } },
  });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].needsRescan === true);
  const before = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(before.profileName, 'SSCDigital.id');
  assert.equal(before.profilePicUrl, 'https://example.com/profile.jpg');
  await manager.shutdown();

  const mock2 = createMockBaileys();
  const manager2 = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock2.module,
    timing: FAST_TIMING,
  });
  managers.push(manager2);
  const restoredView = manager2.listSessions([{ id: 'wa-cs-utama', name: 'WhatsApp CS' }])[0];
  assert.equal(restoredView.needsRescan, true);
  assert.equal(restoredView.lastDisconnectCode, 401);
  assert.match(restoredView.lastError || '', /scan QR ulang/i);
  assert.equal(restoredView.profileName, 'SSCDigital.id');
  assert.equal(restoredView.profilePicUrl, 'https://example.com/profile.jpg');

  fs.mkdirSync(path.join(tmpDir, 'wa-cs-utama'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'wa-cs-utama', 'creds.json'), '{"mock":true}', 'utf8');
  await manager2.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  const archived = fs.readdirSync(tmpDir).filter((name) => name.startsWith('wa-cs-utama.archived-'));
  assert.equal(archived.length, 1);
  assert.equal(fs.existsSync(path.join(tmpDir, archived[0], 'creds.json')), true);
  const afterArchive = manager2.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(afterArchive.profileName, 'SSCDigital.id');
  assert.equal(afterArchive.lastDisconnectCode, 401);
  assert.equal(afterArchive.lastError, restoredView.lastError);
  assert.equal(afterArchive.needsRescan, true);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('QR kedaluwarsa tidak membuat loop reconnect agresif', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-qrexp-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
    random: () => 0,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { qr: 'qr-payload-expire' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'qr');
  mock.sockets[0].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 408 } } },
  });
  await sleep(150);
  assert.equal(mock.sockets.length, 1);
  const listed = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(listed.status, 'disconnected');
  assert.match(listed.lastError || '', /QR kedaluwarsa/i);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  assert.equal(mock.sockets.length, 2);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Sambungkan untuk QR mempertahankan alasan putus terakhir dan needsRescan UI', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-keep-connect-'));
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
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].needsRescan === true);
  const original = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(original.lastDisconnectCode, 401);
  assert.ok(original.lastDisconnectAt);
  assert.match(original.lastError || '', /scan QR ulang/i);

  const started = await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  assert.notEqual(started.status, 'connected');
  assert.equal(started.lastError, original.lastError);
  assert.equal(started.lastDisconnectAt, original.lastDisconnectAt);
  assert.equal(started.lastDisconnectCode, 401);
  assert.equal(started.needsRescan, true);

  const duringConnect = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.notEqual(duringConnect.status, 'connected');
  assert.equal(duringConnect.lastError, original.lastError);
  assert.equal(duringConnect.lastDisconnectAt, original.lastDisconnectAt);
  assert.equal(duringConnect.lastDisconnectCode, 401);
  assert.equal(duringConnect.needsRescan, true);

  mock.sockets[1].ev.emit('connection.update', { qr: 'qr-payload-keep-connect' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'qr');
  const duringQr = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(duringQr.lastError, original.lastError);
  assert.equal(duringQr.lastDisconnectAt, original.lastDisconnectAt);
  assert.equal(duringQr.lastDisconnectCode, 401);
  assert.equal(duringQr.needsRescan, true);

  const sidecar = JSON.parse(fs.readFileSync(path.join(tmpDir, 'wa-cs-utama.urus-state.json'), 'utf8'));
  assert.equal(sidecar.needsRescan, true);
  assert.equal(sidecar.lastDisconnect?.statusCode, 401);
  assert.equal(sidecar.lastDisconnect?.reason, original.lastError);

  mock.sockets[1].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  const connected = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(connected.needsRescan, false);
  assert.equal(connected.lastError, null);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('QR pairing mempertahankan alasan putus 401 yang sudah tercatat', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-qrkeep-'));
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
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].needsRescan === true);
  const original = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(original.lastDisconnectCode, 401);
  assert.ok(original.lastDisconnectAt);
  assert.match(original.lastError || '', /scan QR ulang/i);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[1].ev.emit('connection.update', { qr: 'qr-payload-keep' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'qr');
  mock.sockets[1].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 408 } } },
  });
  await sleep(150);
  assert.equal(mock.sockets.length, 2);
  const afterQr = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(afterQr.status, 'disconnected');
  assert.equal(afterQr.lastDisconnectCode, 401);
  assert.equal(afterQr.lastDisconnectAt, original.lastDisconnectAt);
  assert.equal(afterQr.lastError, original.lastError);
  assert.doesNotMatch(afterQr.lastError || '', /QR kedaluwarsa/i);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  assert.equal(mock.sockets.length, 3);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('close lain saat QR pairing tidak menimpa alasan putus asli', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-qrclose-'));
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
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].lastDisconnectCode === 401);
  const original = manager.listSessions([{ id: 'wa-cs-utama' }])[0];

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[1].ev.emit('connection.update', { qr: 'qr-payload-other-close' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'qr');
  mock.sockets[1].ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 428 } } },
  });
  await sleep(150);
  assert.equal(mock.sockets.length, 2);
  const afterQr = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(afterQr.lastDisconnectCode, 401);
  assert.equal(afterQr.lastDisconnectAt, original.lastDisconnectAt);
  assert.equal(afterQr.lastError, original.lastError);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('watchdog QR mempertahankan alasan putus asli', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-qrwdt-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: { ...FAST_TIMING, watchdogIntervalMs: 40 },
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
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].lastDisconnectCode === 401);
  const original = manager.listSessions([{ id: 'wa-cs-utama' }])[0];

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[1].ev.emit('connection.update', { qr: 'qr-payload-watchdog' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'qr');
  mock.sockets[1].ws.readyState = 3;
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'disconnected', 1500);
  await sleep(80);
  assert.equal(mock.sockets.length, 2);
  const afterQr = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(afterQr.lastDisconnectCode, 401);
  assert.equal(afterQr.lastDisconnectAt, original.lastDisconnectAt);
  assert.equal(afterQr.lastError, original.lastError);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('putus manual tanpa kode menyimpan lastDisconnectCode null', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-nullcode-'));
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  await manager.disconnectSession('wa-cs-utama');
  const listed = manager.listSessions([{ id: 'wa-cs-utama' }])[0];
  assert.equal(listed.lastDisconnectCode, null);
  await manager.shutdown();

  const manager2 = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => createMockBaileys().module,
    timing: FAST_TIMING,
  });
  managers.push(manager2);
  const restored = manager2.listSessions([{ id: 'wa-cs-utama', name: 'WhatsApp CS' }])[0];
  assert.equal(restored.lastDisconnectCode, null);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('watchdog memulihkan sesi disconnected yang masih punya kredensial', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-watch-'));
  fs.mkdirSync(path.join(tmpDir, 'wa-cs-utama'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'wa-cs-utama', 'creds.json'), '{"mock":true}', 'utf8');
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: { ...FAST_TIMING, watchdogIntervalMs: 40 },
    random: () => 0,
  });
  managers.push(manager);

  await manager.restoreSessions([{ id: 'wa-cs-utama', name: 'WhatsApp CS' }]);
  await waitFor(() => mock.sockets.length === 1);
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  mock.sockets[0].ws.readyState = 3;
  await waitFor(() => mock.sockets.length === 2, 1500);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('putus manual tidak disambung ulang oleh watchdog atau restore', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-wa-manual-'));
  fs.mkdirSync(path.join(tmpDir, 'wa-cs-utama'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'wa-cs-utama', 'creds.json'), '{"mock":true}', 'utf8');
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: { ...FAST_TIMING, watchdogIntervalMs: 40 },
  });
  managers.push(manager);

  await manager.startSession({ id: 'wa-cs-utama', name: 'WhatsApp CS' });
  mock.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions([{ id: 'wa-cs-utama' }])[0].status === 'connected');
  await manager.disconnectSession('wa-cs-utama');
  await sleep(150);
  assert.equal(mock.sockets.length, 1);
  await manager.shutdown();

  const mock2 = createMockBaileys();
  const manager2 = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock2.module,
    timing: FAST_TIMING,
  });
  managers.push(manager2);
  await manager2.restoreSessions([{ id: 'wa-cs-utama', name: 'WhatsApp CS' }]);
  await sleep(80);
  assert.equal(mock2.sockets.length, 0);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const SESSION = { id: 'wa-cs-utama', name: 'WhatsApp CS' };
const close = (sock, statusCode) =>
  sock.ev.emit('connection.update', {
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode } } },
  });

function staleSetup(label, sidecar) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `urus-wa-${label}-`));
  const authDir = path.join(tmpDir, SESSION.id);
  const credsFile = path.join(authDir, 'creds.json');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(credsFile, '{"me":{"id":"628000:10@s.whatsapp.net"},"registered":false}', 'utf8');
  if (sidecar) {
    fs.writeFileSync(path.join(tmpDir, `${SESSION.id}.urus-state.json`), JSON.stringify(sidecar), 'utf8');
  }
  const mock = createMockBaileys();
  const manager = createWaManager({
    sessionsDir: tmpDir,
    loadBaileys: async () => mock.module,
    timing: FAST_TIMING,
    random: () => 0,
  });
  managers.push(manager);
  const view = () => manager.listSessions([SESSION])[0];
  const archives = () => fs.readdirSync(tmpDir).filter((name) => name.includes('.archived-')).length;
  return { tmpDir, credsFile, mock, manager, view, archives };
}

for (const [label, sidecar] of [
  ['needsrescan', { needsRescan: true }],
  ['awaitingqr', { awaitingQr: true }],
  ['pairing', { pairingIncomplete: true }],
]) {
  test(`Sambungkan mengarsipkan kredensial basi (${label})`, async () => {
    const t = staleSetup(label, sidecar);
    await t.manager.startSession(SESSION);
    assert.equal(fs.existsSync(t.credsFile), false);
    assert.equal(t.archives(), 1);
    t.mock.sockets[0].ev.emit('connection.update', { qr: 'qr-baru' });
    await waitFor(() => t.view().qrDataUrl);
    fs.rmSync(t.tmpDir, { recursive: true, force: true });
  });
}

test('kasus 03:27: 401, QR, penutupan tanpa open, Sambungkan lagi menghasilkan QR baru', async () => {
  const t = staleSetup('0327', { needsRescan: true });
  await t.manager.startSession(SESSION);
  t.mock.sockets[0].ev.emit('connection.update', { qr: 'qr-pertama' });
  await waitFor(() => t.view().status === 'qr');
  fs.writeFileSync(t.credsFile, '{"me":{"id":"628000:10@s.whatsapp.net"}}', 'utf8');
  // Keadaan produksi: folder berisi creds setengah jadi, sidecar needsRescan + awaitingQr.
  await t.manager.disconnectSession(SESSION.id);
  fs.writeFileSync(
    path.join(t.tmpDir, `${SESSION.id}.urus-state.json`),
    JSON.stringify({ needsRescan: true, awaitingQr: true }),
    'utf8'
  );
  await t.manager.startSession(SESSION);
  assert.equal(fs.existsSync(t.credsFile), false);
  t.mock.sockets[1].ev.emit('connection.update', { qr: 'qr-kedua' });
  await waitFor(() => t.view().status === 'qr' && t.view().qrDataUrl);
  fs.rmSync(t.tmpDir, { recursive: true, force: true });
});

test('401 tanpa QR membuat QR baru otomatis, hanya sekali', async () => {
  const t = staleSetup('auto401');
  await t.manager.startSession(SESSION);
  close(t.mock.sockets[0], 401);
  await waitFor(() => t.mock.sockets.length === 2);
  assert.equal(fs.existsSync(t.credsFile), false);
  assert.equal(t.archives(), 1);
  close(t.mock.sockets[1], 401);
  await waitFor(() => t.view().status === 'disconnected');
  await sleep(100);
  assert.equal(t.mock.sockets.length, 2);
  assert.equal(t.view().needsRescan, true);
  fs.rmSync(t.tmpDir, { recursive: true, force: true });
});

test('sambung ulang setelah 515 ditolak 401 menghasilkan QR baru', async () => {
  const t = staleSetup('515-401', { needsRescan: true });
  await t.manager.startSession(SESSION);
  t.mock.sockets[0].ev.emit('connection.update', { qr: 'qr-pertama' });
  await waitFor(() => t.view().status === 'qr');
  fs.writeFileSync(t.credsFile, '{"me":{"id":"628000:10@s.whatsapp.net"}}', 'utf8');
  close(t.mock.sockets[0], 515);
  await waitFor(() => t.mock.sockets.length === 2);
  close(t.mock.sockets[1], 401);
  await waitFor(() => t.mock.sockets.length === 3);
  assert.equal(fs.existsSync(t.credsFile), false);
  t.mock.sockets[2].ev.emit('connection.update', { qr: 'qr-kedua' });
  await waitFor(() => t.view().status === 'qr' && t.view().qrDataUrl);
  fs.rmSync(t.tmpDir, { recursive: true, force: true });
});

test('restore setelah restart tidak mengarsipkan sesi yang masih valid', async () => {
  const t = staleSetup('restore', {
    needsRescan: false,
    awaitingQr: false,
    pairingIncomplete: true,
    lastDisconnect: { statusCode: 401, at: '2026-12-30T02:15:52.000Z' },
  });
  await t.manager.restoreSessions([SESSION]);
  assert.equal(t.mock.sockets.length, 1);
  assert.equal(fs.existsSync(t.credsFile), true);
  assert.equal(t.archives(), 0);
  fs.rmSync(t.tmpDir, { recursive: true, force: true });
});
