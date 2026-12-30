import { fileURLToPath } from 'node:url';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createEnvManager, maskSecret } from './env.mjs';
import { createStore } from './store.mjs';
import { createAiEngine } from './ai-engine.mjs';
import { createAppServer } from './server.mjs';
import { TEST_AUTH_ENV, authFetch as fetch } from './test-auth.mjs';

const FAKE_GEMINI_SECRET = 'AIzaSyTESTSECRETKEY_DO_NOT_LEAK_9876';
const FAKE_WA_TOKEN = 'EAAGm0PX4ZCpsBA_SUPER_SECRET_TOKEN_4321';

let tmpDir;
let baseUrl;
let appInstance;
let capturedAiHeaders = null;
let capturedAiUrl = null;

async function api(route, options = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, text, json };
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-chat-test-'));
  const geminiEnvPath = path.join(tmpDir, 'gemini.env');
  const channelsSecretPath = path.join(tmpDir, 'channels.json');
  const dataFile = path.join(tmpDir, 'store.json');
  const sessionsDir = path.join(tmpDir, 'sessions');
  const usagePath = path.join(tmpDir, 'gemini-usage.json');
  const metaPath = path.join(tmpDir, 'gemini-meta.json');

  fs.writeFileSync(geminiEnvPath, `GEMINI_API_KEY=${FAKE_GEMINI_SECRET}\n`, 'utf8');

  const env = createEnvManager({ geminiEnvPath, channelsSecretPath });
  fs.copyFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'test-fixture-store.json'), dataFile);
  const store = createStore({ dataFile });
  const aiEngine = createAiEngine({
    env,
    fetchImpl: async (url, init) => {
      capturedAiUrl = String(url);
      capturedAiHeaders = init?.headers || {};
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: 'Halo Kak, invoice resmi segera kami kirimkan hari ini ya!' }],
              },
            },
          ],
        }),
      };
    },
  });

  appInstance = createAppServer({ authEnv: TEST_AUTH_ENV,
    port: 0,
    env,
    store,
    aiEngine,
    waOptions: { sessionsDir },
    usagePath,
    metaPath,
  });

  await new Promise((resolve) => {
    appInstance.server.listen(0, '127.0.0.1', resolve);
  });
  const addr = appInstance.server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  if (appInstance?.server) {
    await new Promise((resolve) => appInstance.server.close(resolve));
  }
  if (tmpDir) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('1. GET /health mengembalikan status sehat dan tidak pernah membocorkan GEMINI_API_KEY', async () => {
  const preflight = await fetch(`${baseUrl}/api/gemini/usage`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:3000',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Private-Network': 'true',
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-private-network'), 'true');
  const res = await api('/health');
  assert.equal(res.status, 200);
  assert.equal(res.json.ok, true);
  assert.deepEqual(res.json, { ok: true, status: 'ok' });
  assert.equal(res.text.includes(FAKE_GEMINI_SECRET), false);
});

test('2. Filter percakapan (waitingRoom, channel, search) dan balas pelanggan + catatan internal', async () => {
  const waitingRes = await api('/api/conversations?tab=waiting');
  assert.equal(waitingRes.status, 200);
  assert.ok(waitingRes.json.conversations.length >= 1);
  assert.ok(waitingRes.json.conversations.every((c) => c.waitingRoom === true));

  const replyRes = await api('/api/conversations/conv-1/messages', {
    method: 'POST',
    body: JSON.stringify({ text: 'Siap kak, invoice BCA sudah kami siapkan.', isInternal: false }),
  });
  assert.equal(replyRes.status, 201);
  assert.equal(replyRes.json.message.isInternal, false);

  const noteRes = await api('/api/conversations/conv-1/messages', {
    method: 'POST',
    body: JSON.stringify({ text: 'Catatan internal: cek stok gudang timur.', isInternal: true }),
  });
  assert.equal(noteRes.status, 201);
  assert.equal(noteRes.json.message.isInternal, true);
});

test('3. AI Suggest menggunakan header x-goog-api-key (bukan query URL) dan tidak membocorkan key', async () => {
  const res = await api('/api/conversations/conv-1/ai-suggest', { method: 'POST', body: '{}' });
  assert.equal(res.status, 200);
  assert.equal(res.json.source, 'gemini');
  assert.equal(res.json.modelUsed, 'gemini-3.5-flash-lite');
  assert.ok(capturedAiUrl && !capturedAiUrl.includes('key='));
  assert.equal(capturedAiHeaders['x-goog-api-key'], FAKE_GEMINI_SECRET);
  assert.equal(res.text.includes(FAKE_GEMINI_SECRET), false);
});

test('4. Kontak CRUD, master label, ekspor CSV, dan impor CSV bekerja penuh', async () => {
  const lblRes = await api('/api/labels', {
    method: 'POST',
    body: JSON.stringify({ name: 'Prioritas Q4', color: '#8D5A34' }),
  });
  assert.equal(lblRes.status, 201);
  const labelId = lblRes.json.label.id;

  const createRes = await api('/api/contacts', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Bagas Prakoso',
      phone: '+62 812-0000-9999',
      email: 'bagas@kopi.id',
      channelId: 'ch-wa-1',
      labelIds: [labelId],
      notes: 'Pelanggan baru dari event',
    }),
  });
  assert.equal(createRes.status, 201);
  const contactId = createRes.json.contact.id;

  const csvExport = await api('/api/contacts/export.csv');
  assert.equal(csvExport.status, 200);
  assert.ok(csvExport.text.includes('Bagas Prakoso'));

  const csvImport = await api('/api/contacts/import-csv', {
    method: 'POST',
    body: JSON.stringify({
      csv: 'Nama,Telepon,Email,Saluran,Label,Catatan\nDewi Lestari,+62815112233,dewi@mail.id,whatsapp,VIP,Dari impor CSV',
    }),
  });
  assert.equal(csvImport.status, 201);
  assert.equal(csvImport.json.imported, 1);

  const delRes = await api(`/api/contacts/${contactId}`, { method: 'DELETE' });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.json.deleted, true);
});

test('5. Pipeline add lead, pindah stage, dan ubah status Open -> Won/Lost', async () => {
  const addRes = await api('/api/leads', {
    method: 'POST',
    body: JSON.stringify({
      pipelineId: 'pipe-sales',
      stageId: 'stg-1',
      contactId: 'cnt-3',
      title: 'Deal Hampers Korporat 100 Box',
      value: 16500000,
    }),
  });
  assert.equal(addRes.status, 201);
  const leadId = addRes.json.lead.id;

  const moveRes = await api(`/api/leads/${leadId}`, {
    method: 'PATCH',
    body: JSON.stringify({ stageId: 'stg-5', status: 'won' }),
  });
  assert.equal(moveRes.status, 200);
  assert.equal(moveRes.json.lead.stageId, 'stg-5');
  assert.equal(moveRes.json.lead.status, 'won');
});

test('6. Kampanye broadcast mode simulasi (dryRun) menghitung target & mengeksekusi aman', async () => {
  const res = await api('/api/campaigns', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Siaran Uji Dry Run',
      channelId: 'ch-wa-api',
      message: 'Halo pelanggan VIP, promo kopi baru tersedia!',
      labelIds: ['lbl-vip'],
      excludeLabelIds: ['lbl-complaint'],
      broadcastTime: '2026-12-28 09:00 WIB',
      delaySeconds: 10,
      dryRun: true,
    }),
  });
  assert.equal(res.status, 201);
  assert.equal(res.json.campaign.status, 'simulated');
  assert.equal(res.json.campaign.dryRun, true);
  assert.ok(res.json.campaign.stats.totalTarget >= 1);
});

test('7. Otomasi Balasan Otomatis (Online/Offline + jam kerja WIB) dapat diperbarui', async () => {
  const res = await api('/api/automations/auto-response', {
    method: 'PUT',
    body: JSON.stringify({
      timezone: 'Asia/Jakarta',
      online: { enabled: true, message: 'Halo, tim Sidiq sedang aktif!' },
      offline: { enabled: true, message: 'Maaf kami sedang di luar jam kerja WIB.' },
    }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.json.autoResponse.timezone, 'Asia/Jakarta');
  assert.equal(res.json.autoResponse.online.message, 'Halo, tim Sidiq sedang aktif!');
  assert.equal(res.json.autoResponse.offline.message, 'Maaf kami sedang di luar jam kerja WIB.');
});

test('8. Chatbot Builder CRUD dan simulasi pesan masuk memicu chatbot', async () => {
  const createRes = await api('/api/automations/chatbots', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Bot Promo Kopi Test',
      channelIds: ['ch-wa-1'],
      isActive: true,
      triggers: [
        { id: 't-new', type: 'chat-in', matchMode: 'contains', keywords: ['voucherpromo'], labelIds: [] },
      ],
      actions: [
        { id: 'a-new', type: 'send-text', value: 'Kode voucher Anda: SIDIQ20!', label: 'Kirim Voucher' },
      ],
    }),
  });
  assert.equal(createRes.status, 201);
  const botId = createRes.json.chatbot.id;

  const simRes = await api('/api/conversations/conv-1/simulate-incoming', {
    method: 'POST',
    body: JSON.stringify({ text: 'Halo kak saya mau minta voucherpromo dong' }),
  });
  assert.equal(simRes.status, 201);
  assert.ok(simRes.json.triggeredAutomations.length >= 1);
  assert.ok(simRes.json.triggeredAutomations[0].message.text.includes('SIDIQ20'));

  const delRes = await api(`/api/automations/chatbots/${botId}`, { method: 'DELETE' });
  assert.equal(delRes.status, 200);
});

test('9. Template Quick Reply dan Pesan Interaktif (button max 3 & list) CRUD', async () => {
  const qrRes = await api('/api/templates/quick-replies', {
    method: 'POST',
    body: JSON.stringify({ alias: 'promo', title: 'Info Promo', text: 'Promo diskon 20% hari ini!' }),
  });
  assert.equal(qrRes.status, 201);
  assert.equal(qrRes.json.quickReply.alias, '/promo');

  const intRes = await api('/api/templates/interactive', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Pilih Kategori',
      kind: 'button',
      title: 'Kategori Produk',
      body: 'Silakan pilih kategori:',
      footer: 'Urus Chat',
      buttons: [
        { label: 'Biji Kopi' },
        { label: 'Hampers' },
        { label: 'Reseller' },
        { label: 'Keempat Harus Terpotong' },
      ],
    }),
  });
  assert.equal(intRes.status, 201);
  assert.equal(intRes.json.interactiveMessage.buttons.length, 3);
});

test('10. Laporan analitik mengembalikan KPI, performa saluran, agen, pipeline, dan insight WA', async () => {
  const res = await api('/api/reports');
  assert.equal(res.status, 200);
  assert.ok(res.json.kpi.totalConversations >= 1);
  assert.ok(Array.isArray(res.json.channelPerformance) && res.json.channelPerformance.length >= 5);
  assert.ok(Array.isArray(res.json.agentPerformance) && res.json.agentPerformance.length >= 4);
  assert.ok(Array.isArray(res.json.pipelineBreakdown) && res.json.pipelineBreakdown.length >= 2);
  assert.ok(Array.isArray(res.json.waTemplateInsights) && res.json.waTemplateInsights.length >= 1);
});

test('11. Masking secret kredensial saluran: token disimpan aman & hanya tampil *** + 4 karakter terakhir', async () => {
  assert.equal(maskSecret(FAKE_WA_TOKEN), '***4321');
  const saveRes = await api('/api/channels/credentials/whatsappCloud', {
    method: 'PUT',
    body: JSON.stringify({
      enabled: true,
      phoneNumberId: '1029384756',
      accessToken: FAKE_WA_TOKEN,
      verifyToken: 'my_verify_token_8899',
    }),
  });
  assert.equal(saveRes.status, 200);
  assert.equal(saveRes.json.credentials.accessToken, '***4321');
  assert.equal(saveRes.json.credentials.verifyToken, '***8899');
  assert.equal(saveRes.text.includes(FAKE_WA_TOKEN), false);

  const channelsRes = await api('/api/channels');
  assert.equal(channelsRes.status, 200);
  assert.equal(channelsRes.json.channelCredentials.whatsappCloud.accessToken, '***4321');
  assert.equal(channelsRes.text.includes(FAKE_WA_TOKEN), false);
  assert.equal(channelsRes.text.includes(FAKE_GEMINI_SECRET), false);

  const bootRes = await api('/api/bootstrap');
  assert.equal(bootRes.status, 200);
  assert.equal(bootRes.text.includes(FAKE_WA_TOKEN), false);
  assert.equal(bootRes.text.includes(FAKE_GEMINI_SECRET), false);
});

test('12. Pemakaian Gemini terbaca tanpa secret, status hanya bisa diubah dari localhost', async () => {
  const usageRes = await api('/api/gemini/usage');
  assert.equal(usageRes.status, 200);
  assert.equal(usageRes.json.billing.label, 'API Gemini: gratis');
  assert.equal(usageRes.json.costIdr, 0);
  assert.equal(usageRes.text.includes(FAKE_GEMINI_SECRET), false);
  assert.ok(Array.isArray(usageRes.json.bySource));
  assert.ok(usageRes.json.checkedAt);
  assert.equal(Number.isNaN(Date.parse(usageRes.json.checkedAt)), false);
  const usageAgain = await api('/api/gemini/usage');
  assert.ok(Date.parse(usageAgain.json.checkedAt) >= Date.parse(usageRes.json.checkedAt));
  assert.equal(usageAgain.json.tokens.total, usageRes.json.tokens.total);

  const bad = await api('/api/gemini/billing', {
    method: 'PUT',
    body: JSON.stringify({ status: 'gratis' }),
  });
  assert.equal(bad.status, 200);
  assert.equal(bad.json.billing.status, 'gratis');

  const invalid = await api('/api/gemini/billing', {
    method: 'PUT',
    body: JSON.stringify({ status: 'menebak' }),
  });
  assert.equal(invalid.status, 400);
});
