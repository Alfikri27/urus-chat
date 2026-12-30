import test from 'node:test';
import assert from 'node:assert/strict';
import { deliveryState, mergeLocalOutgoing } from '../delivery';
import type { ChatMessage, Conversation } from '../types';

const base: ChatMessage = {
  id: 'm', senderType: 'agent', senderName: 'A', type: 'text', text: 'Halo',
  status: 'sent', isInternal: false, createdAt: '2026-12-30T03:00:00.000Z',
};

test('pesan lama deliveredViaBaileys=false tampil gagal', () => {
  assert.equal(deliveryState({ ...base, deliveredViaBaileys: false, deliveryError: 'bad-request' }), 'failed');
});

test('tanpa konfirmasi tidak ada centang', () => {
  assert.equal(deliveryState(base), 'none');
  assert.equal(deliveryState({ ...base, status: 'delivered' }), 'none');
  assert.equal(deliveryState({ ...base, status: 'pending', waMessageId: 'X' }), 'pending');
});

test('riwayat WhatsApp dan konfirmasi worker tampil terkirim/diterima', () => {
  assert.equal(deliveryState({ ...base, waMessageId: 'HIST' }), 'sent');
  assert.equal(deliveryState({ ...base, deliveredViaBaileys: true, status: 'delivered' }), 'delivered');
  assert.equal(deliveryState({ ...base, deliveredViaBaileys: true, status: 'read' }), 'read');
});

test('pesan lokal gagal bertahan saat polling dan hilang setelah worker memilikinya', () => {
  const local: ChatMessage = { ...base, id: 'l', status: 'failed', localOnly: true, clientMessageId: 'c1' };
  const conv = { id: 'c', messages: [local] } as unknown as Conversation;
  const empty = { id: 'c', messages: [] } as unknown as Conversation;
  assert.equal(mergeLocalOutgoing([conv], [empty])[0].messages.length, 1);
  const server = { id: 'c', messages: [{ ...base, id: 's', clientMessageId: 'c1' }] } as unknown as Conversation;
  assert.deepEqual(mergeLocalOutgoing([conv], [server])[0].messages.map((m) => m.id), ['s']);
});
