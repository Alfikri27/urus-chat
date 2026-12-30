import type { ChatMessage, Conversation } from './types';

export type DeliveryState = 'pending' | 'failed' | 'sent' | 'delivered' | 'read' | 'none';

/**
 * Centang hanya boleh tampil bila ada konfirmasi: worker (deliveredViaBaileys) atau
 * pesan yang memang berasal dari WhatsApp (riwayat, punya waMessageId).
 */
export function deliveryState(msg: ChatMessage): DeliveryState {
  if (msg.senderType !== 'agent' || msg.isInternal) return 'none';
  if (msg.status === 'pending') return 'pending';
  if (msg.status === 'failed' || msg.deliveredViaBaileys === false) return 'failed';
  const confirmed = msg.deliveredViaBaileys === true || Boolean(msg.waMessageId);
  return confirmed ? msg.status : 'none';
}

/**
 * Gabungkan data worker dengan pesan lokal yang belum sampai ke worker
 * (sedang dikirim atau gagal) agar tidak hilang saat polling.
 */
export function mergeLocalOutgoing(previous: Conversation[], incoming: Conversation[]): Conversation[] {
  return incoming.map((conv) => {
    const before = previous.find((c) => c.id === conv.id);
    if (!before) return conv;
    const known = new Set(conv.messages.map((m) => m.clientMessageId).filter(Boolean));
    const localOnly = before.messages.filter((m) => m.localOnly && !known.has(m.clientMessageId));
    if (!localOnly.length) return conv;
    return {
      ...conv,
      messages: [...conv.messages, ...localOnly].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    };
  });
}
