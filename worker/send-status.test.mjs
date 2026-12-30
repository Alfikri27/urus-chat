import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createWaManager, describeSendError, socketState } from './wa-manager.mjs';
import { resolveMessageIdentity } from './wa-history.mjs';
import { createStore } from './store.mjs';
import { createAppServer } from './server.mjs';
import { TEST_AUTH_ENV, authFetch as fetch } from './test-auth.mjs';

const TIMING = {
  restartDelayMs: 20, reconnectBaseMs: 20, reconnectMaxMs: 40, reconnectJitterMs: 0,
  sendGapMinMs: 0, sendGapMaxMs: 0, readDelayMinMs: 0, readDelayMaxMs: 0, retryDelaysMs: [1, 1, 1],
  watchdogIntervalMs: 30, idleUnavailableMs: 10, historyRecoverDelayMs: 0, historyStableDelayMs: 0,
  historyChatGapMs: 0, ackTimeoutMs: 80,
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 1500) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (fn()) return;
    await sleep(10);
  }
  throw new Error('timeout');
}

// mode: 'ack' | 'reject' | 'silent' | 'throw'
function mockBaileys(control) {
  const sockets = [];
  function makeWASocket(config) {
    const ev = new EventEmitter();
    const ws = new EventEmitter();
    ws.isOpen = true;
    ws.isConnecting = false;
    const sock = {
      config,
      user: { id: '6281234567890:1@s.whatsapp.net' },
      ws,
      ev,
      sent: [],
      sendMessage: async (jid, content, options) => {
        sock.sent.push({ jid, content, messageId: options?.messageId });
        if (control.mode === 'throw') {
          const err = new Error('bad-request');
          err.data = 400;
          err.output = { statusCode: 500 };
          throw err;
        }
        if (control.mode !== 'silent') {
          const attrs = { id: options.messageId, ...(control.mode === 'reject' ? { error: '463' } : {}) };
          setTimeout(() => ws.emit('CB:ack,class:message', { attrs }), 5);
        }
        return { key: { id: options.messageId } };
      },
      sendPresenceUpdate: async () => {},
      readMessages: async () => {},
      logout: async () => {},
      end: () => { ws.isOpen = false; },
    };
    sockets.push(sock);
    return sock;
  }
  let n = 0;
  return {
    sockets,
    module: {
      default: makeWASocket,
      useMultiFileAuthState: async () => ({ state: { creds: {}, keys: {} }, saveCreds: async () => {} }),
      DisconnectReason: { loggedOut: 401, badSession: 500, restartRequired: 515, connectionReplaced: 440 },
      fetchLatestBaileysVersion: async () => ({ version: [2, 3000, 1] }),
      generateMessageIDV2: () => `3EBTEST${++n}`,
    },
  };
}

const cleanups = [];
after(async () => {
  for (const fn of cleanups) await fn();
});

async function setup(mode = 'ack') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-send-'));
  const control = { mode };
  const baileys = mockBaileys(control);
  const manager = createWaManager({ sessionsDir: path.join(dir, 'sessions'), loadBaileys: async () => baileys.module, timing: TIMING });
  const dataFile = path.join(dir, 'store.json');
  const at = new Date(Date.now() - 1000).toISOString();
  fs.writeFileSync(dataFile, JSON.stringify({
    conversations: [{
      id: 'conv-1', contactId: 'c-1', channelId: 'ch-wa-1', channelType: 'whatsapp', status: 'open',
      waSessionId: 'wa-1', remoteJid: '628111222333@s.whatsapp.net', lastMessageAt: at, labelIds: [],
      messages: [
        { id: 'old-failed', senderType: 'agent', senderName: 'A', type: 'text', text: 'Halo lama', status: 'sent', deliveredViaBaileys: false, deliveryError: 'bad-request', isInternal: false, createdAt: at },
        { id: 'history', senderType: 'agent', senderName: 'HP', type: 'text', text: 'dari HP', status: 'sent', waMessageId: 'HIST1', isInternal: false, createdAt: at },
      ],
    }],
    contacts: [{ id: 'c-1', name: 'Okta', phone: '+628111222333', labelIds: [] }],
    agents: [], channels: [], waSessions: [{ id: 'wa-1', name: 'Toko', status: 'disconnected' }],
    leads: [], campaigns: [], chatbots: [], quickReplies: [], interactiveMessages: [],
  }));
  const store = createStore({ dataFile });
  const { server } = createAppServer({ authEnv: TEST_AUTH_ENV,
    store, waManager: manager, restoreWaSessions: false,
    usagePath: path.join(dir, 'usage.json'), metaPath: path.join(dir, 'meta.json'),
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (url, body) => {
    const res = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return { status: res.status, body: await res.json() };
  };
  cleanups.push(async () => {
    await manager.shutdown();
    server.close();
  });
  const msg = (id) => store.getState().conversations[0].messages.find((m) => m.id === id);
  await post('/api/wa/sessions/wa-1/connect');
  await waitFor(() => baileys.sockets.length === 1);
  await sleep(10);
  baileys.sockets[0].ev.emit('connection.update', { connection: 'open' });
  await waitFor(() => manager.listSessions(store.getState().waSessions)[0].status === 'connected');
  return { store, manager, baileys, control, post, msg, dataFile, sock: baileys.sockets[0] };
}

test('pesan lama gagal tampil failed, riwayat dari WhatsApp tidak', async () => {
  const { msg, sock } = await setup();
  assert.equal(msg('old-failed').status, 'failed');
  assert.equal(msg('history').status, 'sent');
  assert.equal(sock.sent.length, 0, 'tidak ada kirim ulang otomatis');
});

test('ack server menghasilkan sent, receipt menaikkan ke delivered lalu read', async () => {
  const { post, msg, sock } = await setup('ack');
  const res = await post('/api/conversations/conv-1/messages', { text: 'Halo', clientMessageId: 'c1', status: 'read', deliveredViaBaileys: true });
  assert.equal(res.body.message.status, 'sent');
  const id = res.body.message.id;
  const key = { id: res.body.message.waMessageId, fromMe: true };
  sock.ev.emit('messages.update', [{ key, update: { status: 3 } }]);
  assert.equal(msg(id).status, 'delivered');
  sock.ev.emit('messages.update', [{ key, update: { status: 4 } }]);
  assert.equal(msg(id).status, 'read');
  sock.ev.emit('messages.update', [{ key, update: { status: 0 } }]);
  assert.equal(msg(id).status, 'read');
  const again = await post('/api/conversations/conv-1/messages', { text: 'Halo', clientMessageId: 'c1' });
  assert.equal(again.body.message.id, id);
  assert.equal(sock.sent.length, 1, 'clientMessageId sama tidak dikirim dua kali');
});

test('tanpa ack tetap pending, ack terlambat mengubah jadi sent, kedaluwarsa jadi failed', async () => {
  const { post, msg, sock, store } = await setup('silent');
  const first = await post('/api/conversations/conv-1/messages', { text: 'Satu' });
  assert.equal(first.body.message.status, 'pending');
  assert.equal(first.body.message.deliveredViaBaileys, undefined);
  sock.ws.emit('CB:ack,class:message', { attrs: { id: first.body.message.waMessageId } });
  assert.equal(msg(first.body.message.id).status, 'sent');
  const second = await post('/api/conversations/conv-1/messages', { text: 'Dua' });
  assert.equal(store.expirePendingMessages(0, Date.now() + 1), 1);
  assert.equal(msg(second.body.message.id).status, 'failed');
});

test('penolakan ack menjadi failed', async () => {
  const { post } = await setup('reject');
  const res = await post('/api/conversations/conv-1/messages', { text: 'Halo' });
  assert.equal(res.body.message.status, 'failed');
  assert.equal(res.body.message.deliveryError, 'rejected-463');
});

test('gagal bad-request lalu coba lagi memakai ID yang sama tanpa duplikasi', async () => {
  const { post, msg, sock, control, store } = await setup('throw');
  const res = await post('/api/conversations/conv-1/messages', { text: 'Halo' });
  const { id, waMessageId } = res.body.message;
  assert.equal(res.body.message.status, 'failed');
  assert.equal(res.body.message.deliveryError, 'bad-request');
  assert.deepEqual([...new Set(sock.sent.map((s) => s.messageId))], [waMessageId]);
  assert.equal((await sock.config.getMessage({ id: waMessageId })).conversation, 'Halo');

  control.mode = 'ack';
  sock.sent.length = 0;
  const url = `/api/conversations/conv-1/messages/${id}/retry`;
  const [a, b] = await Promise.all([post(url), post(url)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(sock.sent.length, 1);
  assert.equal(sock.sent[0].messageId, waMessageId);
  assert.equal(msg(id).status, 'sent');
  assert.equal(store.getState().conversations[0].messages.length, 3);

  const old = await post('/api/conversations/conv-1/messages/old-failed/retry');
  assert.equal(old.body.message.status, 'sent');
  assert.equal((await post('/api/conversations/conv-1/messages/history/retry')).status, 409);
});

test('gema pesan sendiri dengan alamat LID tidak membuat duplikat', async () => {
  const { post, store } = await setup('ack');
  const res = await post('/api/conversations/conv-1/messages', { text: 'Halo' });
  const echo = store.receiveIncomingWaMessage({ sessionId: 'wa-1', remoteJid: '999@lid', lid: '999@lid', fromMe: true, text: 'Halo', waMessageId: res.body.message.waMessageId });
  assert.equal(echo.duplicate, true);
});

test('status sesi mengikuti soket: presence idle tidak membuat Offline, soket tertutup bukan Terhubung', async () => {
  const { manager, store, sock, baileys } = await setup();
  await sleep(120);
  let view = manager.listSessions(store.getState().waSessions)[0];
  assert.equal(view.status, 'connected');
  assert.equal(view.online, true);
  sock.ws.isOpen = false;
  view = manager.listSessions(store.getState().waSessions)[0];
  assert.notEqual(view.status, 'connected');
  assert.equal(view.online, false);
  await waitFor(() => baileys.sockets.length === 2);
});

test('helper: status soket, info error aman, identitas Baileys 7', () => {
  assert.equal(socketState({ ws: { isOpen: false, isConnecting: false } }), 'closed');
  assert.equal(socketState({ ws: { isOpen: true } }), 'open');
  const err = new Error('gagal 628111222333@s.whatsapp.net RAHASIA');
  err.data = 400;
  const info = describeSendError(err, 'RAHASIA');
  assert.ok(!/628111|RAHASIA/.test(info.message));
  assert.equal(info.serverCode, 400);
  assert.match(info.source, /\.mjs:\d+/);
  const who = resolveMessageIdentity({ key: { remoteJid: '999@lid', remoteJidAlt: '628111222333@s.whatsapp.net' } });
  assert.equal(who.phone, '+628111222333');
  assert.equal(who.lid, '999@lid');
  assert.equal(who.waJid, '628111222333@s.whatsapp.net');
});
