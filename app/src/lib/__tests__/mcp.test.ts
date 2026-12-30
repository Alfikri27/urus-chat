import assert from 'node:assert/strict';
import { test } from 'node:test';
import { discovery, handleMcpPost } from '../mcp-server';
import { createMcpServer } from '../mcp-data';
import { maskEmail, maskName, maskPhone, scrub } from '../mcp-mask.mjs';
import { buildSnapshot } from '../../../../worker/mcp-snapshot.mjs';

const TOKEN = 'token-mcp-uji';
const TOOLS = ['urus_chat_summary', 'urus_chat_conversations', 'urus_chat_contacts', 'urus_chat_leads'];

// State worker palsu yang disusupi rahasia; dilewatkan ke pembuat snapshot asli.
const state = {
  agents: [{ id: 'agent-1', name: 'Agen', password_hash: 'RAHASIA' }],
  contacts: [
    { id: 'cnt-1', name: 'Budi Santoso', phone: '+62 812-3456-1234', email: 'budi@contoh.id', channelType: 'whatsapp', labelIds: ['lbl-vip'], notes: 'RAHASIA', alamat: 'RAHASIA', lastActiveAt: '2026-12-26T01:00:00.000Z' },
    { id: 'cnt-2', name: '6281399998888', phone: '6281399998888', email: '', channelType: 'whatsapp', labelIds: [], lastActiveAt: null },
  ],
  conversations: [
    { id: 'conv-1', contactId: 'cnt-1', channelType: 'whatsapp', status: 'open', unreadCount: 2, lastMessageAt: '2026-12-26T01:00:00.000Z', messages: [{ text: 'RAHASIA isi chat' }, { text: 'RAHASIA' }] },
    { id: 'conv-2', contactId: 'cnt-2', channelType: 'whatsapp', status: 'resolved', unreadCount: 0, lastMessageAt: '2026-12-26T02:00:00.000Z', messages: [] },
  ],
  channels: [{ id: 'ch-1', type: 'whatsapp', name: 'WA', status: 'connected', identifier: '+62 812-8800-1122', accessToken: 'RAHASIA' }],
  waSessions: [{ id: 'wa-1', name: 'CS', status: 'qr', phone: '+62 813-7700-4455', qrDataUrl: 'data:image/png;base64,RAHASIA', lastError: 'RAHASIA' }],
  leads: [{ id: 'lead-1', pipelineId: 'p', stageId: 's', title: 'PO hubungi 0812-3456-1234 / budi@contoh.id', value: 5000, status: 'open', notes: 'RAHASIA', createdAt: '2026-12-25T00:00:00.000Z', updatedAt: '2026-12-25T00:00:00.000Z' }],
  campaigns: [{ id: 'cmp-1', title: 'Promo', status: 'sent', message: 'RAHASIA', stats: { totalTarget: 7 } }],
  channelCredentials: { whatsappCloud: { accessToken: 'RAHASIA' } },
  aiSettings: { apiKey: 'RAHASIA' },
};
const snapshot = buildSnapshot(state, new Date('2026-12-26T03:00:00.000Z'));
const server = createMcpServer(async () => snapshot);

const LEAK = /RAHASIA|3456-1234|81234561234|081234561234|81399998888|081399998888|budi@|qrDataUrl|channelCredentials|aiSettings|password/;

function post(body: unknown, headers: Record<string, string> = { authorization: `Bearer ${TOKEN}` }, ...rest: [string?]) {
  // rest kosong = pakai TOKEN; rest berisi undefined = env token tidak diatur.
  const token = rest.length ? rest[0] : TOKEN;
  return handleMcpPost(
    new Request('https://contoh.test/api/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    server,
    token,
  );
}
const rpc = (method: string, params?: unknown, id: number = 1) => ({ jsonrpc: '2.0', id, method, params });
const call = async (name: string, args: Record<string, unknown> = {}) =>
  (await (await post(rpc('tools/call', { name, arguments: args }))).json()).result;

test('urus-chat: 401 JSON-RPC tanpa token, token salah, atau env token kosong', async () => {
  for (const headers of [{}, { authorization: 'Bearer salah' }, { authorization: `Basic ${TOKEN}` }]) {
    const res = await post(rpc('tools/list'), headers as Record<string, string>);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.jsonrpc, '2.0');
    assert.equal(body.error.code, -32001);
  }
  for (const token of [undefined, '', '   ']) {
    const res = await post(rpc('tools/list'), { authorization: 'Bearer ' }, token);
    assert.equal(res.status, 401);
    const res2 = await post(rpc('tools/list'), { authorization: `Bearer ${TOKEN}` }, token);
    assert.equal(res2.status, 401);
  }
});

test('urus-chat: initialize, ping, batch, dan tools/list', async () => {
  const init = await (await post(rpc('initialize', { protocolVersion: '2025-06-18' }))).json();
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(init.result.serverInfo.name, 'urus-chat');
  const note = await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(note.status, 202);
  const batch = await (await post([rpc('ping', undefined, 1), rpc('tools/list', undefined, 2)])).json();
  assert.equal(batch.length, 2);
  assert.deepEqual(batch[1].result.tools.map((t: { name: string }) => t.name), TOOLS);
  for (const t of batch[1].result.tools) assert.equal(t.annotations.readOnlyHint, true);
});

test('urus-chat: GET discovery ringan tanpa data privat', async () => {
  const res = discovery(server, new Request('https://contoh.test/api/mcp'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.name, 'urus-chat');
  assert.deepEqual(body.tools, TOOLS);
  assert.deepEqual(Object.keys(body).sort(), ['auth', 'name', 'protocol', 'protocolVersion', 'tools', 'transport', 'version']);
});

test('urus-chat: ringkasan, filter status, dan paging', async () => {
  const s = (await call('urus_chat_summary')).structuredContent;
  assert.equal(s.generatedAt, '2026-12-26T03:00:00.000Z');
  assert.deepEqual(s.conversations, { total: 2, byStatus: { open: 1, pending: 0, resolved: 1 }, unreadMessages: 2, unreadConversations: 1 });
  assert.deepEqual([s.contacts, s.leads, s.campaigns, s.channels], [2, 1, 1, 1]);
  assert.equal(s.waSessions.byStatus.qr, 1);

  const all = (await call('urus_chat_conversations')).structuredContent;
  assert.deepEqual(all.conversations.map((c: { id: string }) => c.id), ['conv-2', 'conv-1']);
  const open = (await call('urus_chat_conversations', { status: 'open' })).structuredContent;
  assert.equal(open.total, 1);
  assert.equal(open.conversations[0].contactName, 'B*** S***');
  assert.equal(open.conversations[0].messageCount, 2);

  const c = (await call('urus_chat_contacts', { limit: 1 })).structuredContent;
  assert.equal(c.total, 2);
  assert.equal(c.contacts.length, 1);
  // Snapshot berkas tetap tersamar; nomor penuh hanya dari endpoint lokal (revealPhones).
  assert.equal(c.contacts[0].phone, '0812****1234');
  assert.equal(c.contacts[0].phoneStatus, 'known');
  assert.equal(c.contacts[0].email, 'b***@contoh.id');
  const l = (await call('urus_chat_leads', { offset: 1 })).structuredContent;
  assert.deepEqual(l.leads, []);
});

test('urus-chat: snapshot dan keluaran tool tidak memuat data rahasia', async () => {
  assert.doesNotMatch(JSON.stringify(snapshot), LEAK);
  assert.equal(snapshot.campaigns[0].targetCount, 7);
  for (const name of TOOLS) {
    const text = await (await post(rpc('tools/call', { name, arguments: {} }))).text();
    assert.doesNotMatch(text, LEAK);
    assert.doesNotMatch(text, /"isError":true/);
  }
});

test('urus-chat: snapshot yang tidak tersamar tetap disamarkan saat dibaca', async () => {
  const raw = createMcpServer(async () => ({ ...state, source: 'worker-cpu-box', generatedAt: '2026-12-26T03:00:00.000Z' }));
  for (const tool of raw.tools.filter((t) => t.name !== 'urus_chat_contacts')) {
    assert.doesNotMatch(JSON.stringify(await tool.run({})), LEAK);
  }
});

test('urus-chat: MCP privat mengekspos nomor hasil resolusi dan status tersembunyi, tanpa LID', async () => {
  const live = createMcpServer(async () =>
    buildSnapshot(
      { contacts: [{ id: 'a', name: 'A', phone: '+628111111111' }, { id: 'b', name: 'B', phone: '', lid: '999888777@lid' }] },
      new Date(),
      { revealPhones: true },
    ),
  );
  const tool = live.tools.find((t) => t.name === 'urus_chat_contacts')!;
  const out = (await tool.run({})) as { contacts: Array<{ phone: string | null; phoneStatus: string }> };
  assert.deepEqual(out.contacts.map((c) => [c.phone, c.phoneStatus]), [['+628111111111', 'known'], [null, 'hidden']]);
  assert.doesNotMatch(JSON.stringify(out), /999888777|@lid/);
});

test('urus-chat: snapshot tidak ada atau tidak valid menghasilkan data kosong dan catatan', async () => {
  const loaders = [async () => { throw new Error('ENOENT'); }, async () => null, async () => ({ conversations: 'x' })];
  for (const load of loaders) {
    for (const tool of createMcpServer(load).tools) {
      const value = (await tool.run({})) as { note?: string; generatedAt: string | null };
      assert.match(value.note ?? '', /worker/);
      assert.equal(value.generatedAt, null);
    }
  }
});

test('urus-chat: penyamaran', () => {
  assert.equal(maskPhone('+62 812-3456-1234'), '0812****1234');
  assert.equal(maskPhone(maskPhone('+62 812-3456-1234')), '0812****1234');
  assert.equal(maskPhone('12345'), '****');
  assert.equal(maskEmail('ayu@domain.id'), 'a***@domain.id');
  assert.equal(maskName('Ayu Kartika'), 'A*** K***');
  assert.equal(scrub('Kirim 2026-12-26 09:00 nilai 6750000'), 'Kirim 2026-12-26 09:00 nilai 6750000');
  assert.equal(scrub('WA 6281234561234'), 'WA 0812****1234');
});

test('urus-chat: error JSON-RPC standar dan tool tulis tidak ada', async () => {
  const code = async (body: unknown) => (await (await post(body)).json()).error.code;
  assert.equal(await code('{rusak'), -32700);
  assert.equal(await code(rpc('tidak/ada')), -32601);
  assert.equal(await code(rpc('tools/call', { name: 'hapus_semua' })), -32602);
});
