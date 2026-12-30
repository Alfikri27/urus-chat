import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStore } from './store.mjs';
import { buildSnapshot } from './mcp-snapshot.mjs';
import { resolveMessageIdentity, toE164 } from './wa-history.mjs';

const OWN = '+628000000999';
const OWN_LID = '999000@lid';
const own = { pns: new Set([OWN]), lids: new Set([OWN_LID]) };
const at = '2026-12-01T00:00:00.000Z';

const contact = (id, extra) => ({ id, name: id, phone: '', channelType: 'whatsapp', labelIds: [], notes: '', ...extra });
const conv = (id, contactId, remoteJid) => ({
  id, contactId, remoteJid, channelType: 'whatsapp', labelIds: [], lastMessageAt: at,
  messages: [{ id: `m-${id}`, senderType: 'customer', senderName: 'x', text: 'halo', status: 'delivered', createdAt: at }],
});

function seeded(state) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'uc-phone-')), 'store.json');
  fs.writeFileSync(file, JSON.stringify({ agents: [], labels: [], channels: [{ id: 'ch-wa-1', type: 'whatsapp' }], leads: [], lidPhoneMap: {}, waSessions: [{ id: 'wa-1', phone: OWN }], conversations: [], contacts: [], ...state }));
  return { file, store: createStore({ dataFile: file }) };
}
const byId = (store, id) => store.getState().contacts.find((c) => c.id === id);

test('toE164 menolak nomor tidak valid, LID, dan akun resmi 0@', () => {
  for (const bad of ['+62', '0', '0@s.whatsapp.net', '123456789012@lid', '', null, 'abc']) assert.equal(toE164(bad), '', String(bad));
  assert.equal(toE164('081234567890'), '+6281234567890');
  assert.equal(toE164('6281234567890:12@s.whatsapp.net'), '+6281234567890');
});

test('pesan fromMe tidak memakai nomor pemilik sebagai nomor pelanggan', () => {
  const key = { remoteJid: '555@lid', remoteJidAlt: '628000000999@s.whatsapp.net', fromMe: true };
  const identity = resolveMessageIdentity({ key }, {}, own);
  assert.equal(identity.phone, '');
  assert.equal(identity.waJid, '');
  const peer = resolveMessageIdentity({ key: { ...key, remoteJidAlt: '628111111111@s.whatsapp.net' } }, {}, own);
  assert.equal(peer.phone, '+628111111111');
  const sender = resolveMessageIdentity({ key: { remoteJid: '555@lid', senderPn: '628000000999@s.whatsapp.net', fromMe: true } });
  assert.equal(sender.phone, '');
  const incoming = resolveMessageIdentity({ key: { remoteJid: '555@lid', participantPn: '628222222222@s.whatsapp.net' } }, {}, own);
  assert.equal(incoming.phone, '+628222222222');
});

test('backfill saat start: idempoten, tanpa hapus/gabung, LID mentah dan "+62" dikosongkan', () => {
  const { file, store } = seeded({
    contacts: [
      contact('mapped', { phone: '111@lid', lid: '111@lid' }),
      contact('hidden', { phone: '222@lid', lid: '222@lid', name: '222@lid' }),
      contact('official', { phone: '+62', name: '+62', waJid: '0@s.whatsapp.net' }),
      contact('badjid', { phone: '+628333333333', waJid: '+628333333333' }),
      contact('viaconv', { phone: '333@lid', lid: '333@lid' }),
      contact('ownmap', { phone: '444@lid', lid: '444@lid' }),
      contact('manual', { phone: 'ext 12', name: 'Manual' }),
      contact('twin', { phone: '+628444444444', name: 'Twin' }),
      contact('twinlid', { phone: '555@lid', lid: '555@lid' }),
    ],
    conversations: [conv('c1', 'hidden', '222@lid'), conv('c2', 'viaconv', '628555555555@s.whatsapp.net'), conv('c3', 'twin', '628444444444@s.whatsapp.net'), conv('c4', 'twinlid', '555@lid')],
    lidPhoneMap: { '111@lid': '+628111111111', '444@lid': OWN, '555@lid': '+628444444444' },
  });
  assert.equal(byId(store, 'mapped').phone, '+628111111111');
  assert.equal(byId(store, 'hidden').phone, '');
  assert.equal(byId(store, 'hidden').name, 'Pelanggan WA');
  assert.equal(byId(store, 'official').phone, '');
  assert.equal(byId(store, 'official').name, 'WhatsApp');
  assert.equal(byId(store, 'badjid').waJid, '628333333333@s.whatsapp.net');
  assert.equal(byId(store, 'viaconv').phone, '+628555555555');
  assert.equal(byId(store, 'ownmap').phone, '');
  assert.equal(byId(store, 'manual').phone, 'ext 12');
  assert.equal(byId(store, 'twinlid').phone, '+628444444444');
  assert.equal(store.getState().contacts.length, 9);
  assert.equal(store.getState().conversations.length, 4);
  assert.equal(store.getState().conversations.find((c) => c.id === 'c4').contactId, 'twinlid');
  assert.equal(store.backfillContactPhones(), 0);
  const saved = fs.readFileSync(file, 'utf8');
  createStore({ dataFile: file });
  assert.equal(fs.readFileSync(file, 'utf8'), saved);
});

test('pemetaan LID dari Baileys hanya melengkapi kontak yang ada', () => {
  const { store } = seeded({ contacts: [contact('a', { lid: '111@lid' })] });
  store.setOwnIdentity({ pn: '628000000999:3@s.whatsapp.net', lid: '999000:3@lid' });
  assert.deepEqual(store.listUnresolvedLids(), ['111@lid']);
  assert.equal(store.resolveContactPhone('111@lid', '628000000999@s.whatsapp.net'), 0);
  assert.equal(store.resolveContactPhone('777@lid', '628777777777@s.whatsapp.net'), 0);
  assert.equal(store.resolveContactPhone('111@lid', '628111111111:0@s.whatsapp.net'), 1);
  assert.equal(byId(store, 'a').phone, '+628111111111');
  assert.equal(byId(store, 'a').waJid, '628111111111@s.whatsapp.net');
  assert.equal(store.getState().contacts.length, 1);
  assert.deepEqual(store.listUnresolvedLids(), []);
});

test('kontak Baileys 7 (phoneNumber) dan pushName pesan sendiri', () => {
  const { store } = seeded({});
  store.ingestMessagingHistory('wa-1', { contacts: [{ id: '111@lid', phoneNumber: '628111111111@s.whatsapp.net', name: 'Okta' }] });
  assert.equal(store.getState().contacts[0].phone, '+628111111111');
  store.ingestMessagingHistory('wa-1', {
    messages: [{ key: { remoteJid: '222@lid', fromMe: true, id: 'X1', remoteJidAlt: '628000000999@s.whatsapp.net' }, pushName: 'Nama Pemilik', message: { conversation: 'hai' }, messageTimestamp: 1795000000 }],
    extractText: (m) => m.conversation,
  });
  const fresh = store.getState().contacts.find((c) => c.lid === '222@lid');
  assert.equal(fresh.phone, '');
  assert.equal(fresh.name, 'Pelanggan WA');
});

test('snapshot MCP: nomor hasil resolusi untuk MCP privat, tersamar untuk berkas', () => {
  const state = { contacts: [contact('a', { phone: '+628111111111' }), contact('b', { lid: '222@lid' }), contact('c', { phone: '+62' })] };
  const live = buildSnapshot(state, new Date(), { revealPhones: true }).contacts;
  assert.deepEqual(live.map((c) => [c.phone, c.phoneStatus]), [['+628111111111', 'known'], ['', 'hidden'], ['', 'unavailable']]);
  assert.equal(buildSnapshot(state).contacts[0].phone, '0811****1111');
});
