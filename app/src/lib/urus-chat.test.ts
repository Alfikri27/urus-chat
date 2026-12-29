import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContactsCsv,
  computeBroadcastTargetCount,
  computePipelineKpi,
  computeReportsFromState,
  filterConversations,
  formatRupiah,
  formatWibConnectedSince,
  formatWibDateShort,
  formatWibTime,
  generateLocalAiSuggestion,
  maskSecretClient,
  parseContactsCsv,
} from './mock-data';
import { createDemoFixtureState } from './demo-fixture';

test('1. Seed data Urus Chat menyediakan 8 modul data lengkap & realistis', () => {
  const state = createDemoFixtureState();
  assert.ok(state.conversations.length >= 7);
  assert.ok(state.contacts.length >= 8);
  assert.ok(state.pipelines.length >= 2);
  assert.ok(state.leads.length >= 7);
  assert.ok(state.campaigns.length >= 3);
  assert.ok(state.chatbots.length >= 3);
  assert.ok(state.quickReplies.length >= 6);
  assert.ok(state.waTemplates.length >= 4);
  assert.ok(state.interactiveMessages.length >= 4);
});

test('2. Filter Kotak Masuk bekerja untuk waitingRoom, resolved, saluran, label, dan pencarian', () => {
  const state = createDemoFixtureState();
  const waiting = filterConversations(state.conversations, state.contacts, { tab: 'waiting' });
  assert.ok(waiting.length >= 2);
  assert.ok(waiting.every((c) => c.waitingRoom === true));

  const bySession = filterConversations(
    state.conversations.map((c, i) => ({ ...c, waSessionId: i === 0 ? 'wa-a' : 'wa-b' })),
    state.contacts,
    { sessionId: 'wa-a' }
  );
  assert.equal(bySession.length, 1);
  const resolved = filterConversations(state.conversations, state.contacts, { tab: 'resolved' });
  assert.ok(resolved.length >= 1);
  assert.ok(resolved.every((c) => c.status === 'resolved'));

  const igOnly = filterConversations(state.conversations, state.contacts, { channelId: 'ch-ig' });
  assert.equal(igOnly.length, 1);
  assert.equal(igOnly[0].channelType, 'instagram');

  const searchAyu = filterConversations(state.conversations, state.contacts, { q: 'ayu kartika' });
  assert.equal(searchAyu.length, 1);
  assert.equal(searchAyu[0].id, 'conv-1');
});

test('3. Saran AI lokal menghasilkan draf kontekstual Bahasa Indonesia', () => {
  const sHarga = generateLocalAiSuggestion('Clara', 'Berapa harga hampers 50 box?');
  assert.ok(sHarga.includes('Clara'));
  assert.ok(/hampers|harga|daftar/i.test(sHarga));

  const sKomplain = generateLocalAiSuggestion('Siti', 'Kaleng kopi penyok saat diterima');
  assert.ok(sKomplain.includes('Siti'));
  assert.ok(/mohon maaf|penggantian/i.test(sKomplain));
});

test('4. Ekspor dan impor CSV kontak menjaga konsistensi kolom dan label', () => {
  const state = createDemoFixtureState();
  const csv = buildContactsCsv(state.contacts, state.labels);
  assert.ok(csv.includes('Ayu Kartika'));
  assert.ok(csv.includes('VIP'));

  const imported = parseContactsCsv(
    'Nama,Telepon,Email,Saluran,Label,Catatan\nBudi Santoso,+62811998877,budi@kopi.id,whatsapp,VIP;Reseller,Pelanggan uji',
    state
  );
  assert.equal(imported.length, 1);
  assert.equal(imported[0].name, 'Budi Santoso');
  assert.equal(imported[0].channelType, 'whatsapp');
  assert.ok(imported[0].labelIds.includes('lbl-vip'));
  assert.ok(imported[0].labelIds.includes('lbl-reseller'));
});

test('5. KPI Pipeline menghitung total, open, won, lost, dan estimasi nilai Rupiah dengan tepat', () => {
  const state = createDemoFixtureState();
  const kpi = computePipelineKpi(state.leads, 'pipe-sales');
  assert.equal(kpi.total, 5);
  assert.equal(kpi.won, 1);
  assert.equal(kpi.open, 4);
  assert.equal(kpi.lost, 0);
  assert.ok(kpi.estimatedValue > 50000000);
  assert.ok(formatRupiah(kpi.estimatedValue).includes('Rp'));
});

test('6. Kalkulasi target kampanye broadcast mematuhi Include Label & Exclude Label', () => {
  const state = createDemoFixtureState();
  const vipOnly = computeBroadcastTargetCount(state.contacts, ['lbl-vip'], []);
  const allExceptComplaint = computeBroadcastTargetCount(state.contacts, [], ['lbl-complaint']);
  assert.equal(vipOnly, 2);
  assert.equal(allExceptComplaint, state.contacts.length - 1);
});

test('7. Masking secret klien hanya menampilkan *** + 4 karakter terakhir', () => {
  assert.equal(maskSecretClient('EAAGm0PX4ZCpsBA_SECRET_9988'), '***9988');
  assert.equal(maskSecretClient('abc'), '***');
  assert.equal(maskSecretClient(''), '');
  assert.equal(maskSecretClient('***1234'), '***1234');
});

test('8. Laporan analitik menghitung KPI, saluran, agen, pipeline, dan insight WA', () => {
  const state = createDemoFixtureState();
  const report = computeReportsFromState(state);
  assert.equal(report.kpi.totalConversations, state.conversations.length);
  assert.ok(report.kpi.incomingMessages > 0);
  assert.ok(report.kpi.outgoingMessages > 0);
  assert.equal(report.channelPerformance.length, state.channels.length);
  assert.equal(report.agentPerformance.length, state.agents.length);
  assert.equal(report.pipelineBreakdown.length, state.pipelines.length);
  assert.equal(report.waTemplateInsights.length, state.waTemplates.length);
});

test('9. Seed state dan formatter WIB/Rupiah deterministik untuk mencegah React hydration mismatch (#418)', () => {
  const s1 = createDemoFixtureState();
  const s2 = createDemoFixtureState();
  assert.deepEqual(s1, s2);
  assert.equal(s1.conversations[0].lastMessageAt, '2026-12-25T04:15:00.000Z');
  assert.equal(formatWibTime('2026-12-25T04:27:00.000Z'), '11:27 WIB');
  assert.equal(formatWibDateShort('2026-12-25T04:27:00.000Z'), '25 Des, 11:27 WIB');
  assert.equal(formatWibConnectedSince('2026-12-29T01:50:00.000Z'), '29 Des 2026, 08.50 WIB');
  assert.equal(formatWibTime('invalid-date'), '-');
  assert.equal(formatWibDateShort('invalid-date'), '-');
  assert.equal(formatRupiah(6750000), 'Rp 6.750.000');
});
