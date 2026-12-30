import { maskEmail, maskName, scrub } from './mcp-mask.mjs';
import { INTERNAL_HEADER, internalSecret } from './session-core.mjs';
import { EMPTY_INPUT, LIST_INPUT, num, paging, type McpServerDef, type Row } from './mcp-server';

/** Membaca snapshot mentah. Diinjeksi supaya bisa diuji tanpa file. */
export type LoadSnapshot = () => Promise<unknown>;

/** Ambil data terkini langsung dari worker, bukan snapshot statis. */
export const loadLiveWorkerSnapshot: LoadSnapshot = async () => {
  const bases = [
    process.env.URUS_CHAT_WORKER_URL,
    'http://127.0.0.1:3894',
  ].filter((value): value is string => Boolean(value && value.trim()));
  let lastError: unknown;
  for (const base of bases) {
    try {
      const res = await fetch(`${base.replace(/\/+$/, '')}/api/mcp/snapshot`, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json', [INTERNAL_HEADER]: internalSecret() },
        redirect: 'error',
      });
      if (!res.ok) throw new Error(`Worker HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Worker tidak terjangkau');
};

const PHONE_VALUE = /^\+?[\d*]{8,16}$/;
const EMPTY_NOTE = 'Data worker belum tersedia atau tidak valid. MCP membaca worker secara langsung.';

const isRow = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : []);
const text = (v: unknown): string | null => (v === null || v === undefined || v === '' ? null : scrub(v));

async function snapshot(load: LoadSnapshot) {
  let data: unknown;
  try {
    data = await load();
  } catch {
    data = undefined;
  }
  const valid =
    isRow(data) &&
    data.source === 'worker-cpu-box' &&
    typeof data.generatedAt === 'string' &&
    Array.isArray(data.conversations) &&
    Array.isArray(data.contacts);
  const s: Row = valid ? (data as Row) : {};
  return {
    data: s,
    meta: valid
      ? { generatedAt: text(s.generatedAt), source: 'worker-cpu-box' }
      : { generatedAt: null, source: null, note: EMPTY_NOTE },
  };
}

function countBy(items: Row[], keys: string[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const item of items) {
    const key = text(item.status) ?? 'unknown';
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

const page = (items: Row[], args: Record<string, unknown>) => {
  const { limit, offset } = paging(args);
  return { items: items.slice(offset, offset + limit), total: items.length, limit, offset };
};

export function createMcpServer(load: LoadSnapshot): McpServerDef {
  return {
    name: 'urus-chat',
    version: '1.0.0',
    tools: [
      {
        name: 'urus_chat_summary',
        description:
          'Ringkasan Urus Chat: percakapan per status, pesan belum dibaca, jumlah kontak, leads, campaign, channel, dan sesi WhatsApp per status. Data dibaca langsung dari worker (lihat generatedAt).',
        inputSchema: EMPTY_INPUT,
        async run() {
          const { data, meta } = await snapshot(load);
          const conversations = rows(data.conversations);
          return {
            ...meta,
            conversations: {
              total: conversations.length,
              byStatus: countBy(conversations, ['open', 'pending', 'resolved']),
              unreadMessages: conversations.reduce((sum, c) => sum + num(c.unreadCount), 0),
              unreadConversations: conversations.filter((c) => num(c.unreadCount) > 0).length,
            },
            contacts: rows(data.contacts).length,
            leads: rows(data.leads).length,
            campaigns: rows(data.campaigns).length,
            channels: rows(data.channels).length,
            waSessions: {
              total: rows(data.waSessions).length,
              byStatus: countBy(rows(data.waSessions), ['connected', 'connecting', 'qr', 'disconnected']),
            },
          };
        },
      },
      {
        name: 'urus_chat_conversations',
        description:
          'Daftar percakapan terbaru lebih dulu: channel, status, belum dibaca, waktu pesan terakhir, jumlah pesan, dan nama kontak tersamar. Isi pesan tidak tersedia.',
        inputSchema: {
          ...LIST_INPUT,
          properties: {
            ...LIST_INPUT.properties,
            status: { type: 'string', enum: ['open', 'pending', 'resolved'], description: 'Saring menurut status.' },
          },
        },
        async run(args) {
          const { data, meta } = await snapshot(load);
          const status = typeof args.status === 'string' && args.status ? args.status : null;
          const matched = rows(data.conversations)
            .filter((c) => !status || c.status === status)
            .sort((a, b) => String(b.lastMessageAt ?? '').localeCompare(String(a.lastMessageAt ?? '')));
          const { items, ...paged } = page(matched, args);
          return {
            ...meta,
            ...paged,
            conversations: items.map((c) => {
              const name = String(c.contactName ?? '');
              return {
                id: text(c.id),
                channelType: text(c.channelType),
                status: text(c.status),
                unreadCount: num(c.unreadCount),
                lastMessageAt: text(c.lastMessageAt),
                messageCount: num(c.messageCount),
                // Nama yang belum tersamar (snapshot lama/rusak) disamarkan di sini.
                contactName: (name.includes('***') ? name : maskName(scrub(name))) || null,
              };
            }),
          };
        },
      },
      {
        name: 'urus_chat_contacts',
        description: 'Daftar kontak: nama, nomor telepon (E.164) hasil resolusi WhatsApp, phoneStatus (known/hidden/unavailable), email tersamar, channel, label, dan waktu aktif terakhir.',
        inputSchema: LIST_INPUT,
        async run(args) {
          const { data, meta } = await snapshot(load);
          const { items, ...paged } = page(rows(data.contacts), args);
          return {
            ...meta,
            ...paged,
            contacts: items.map((c) => ({
              id: text(c.id),
              name: text(c.name),
              // Hanya deretan nomor yang diteruskan; LID atau teks lain tidak pernah keluar.
              phone: PHONE_VALUE.test(String(c.phone ?? '')) ? String(c.phone) : null,
              phoneStatus: text(c.phoneStatus),
              email: maskEmail(c.email) || null,
              channelType: text(c.channelType),
              labelIds: Array.isArray(c.labelIds) ? c.labelIds.map(text) : [],
              lastActiveAt: text(c.lastActiveAt),
            })),
          };
        },
      },
      {
        name: 'urus_chat_leads',
        description: 'Daftar prospek (leads) pipeline penjualan: judul, pipeline, stage, nilai (Rp), status, dan tanggal.',
        inputSchema: LIST_INPUT,
        async run(args) {
          const { data, meta } = await snapshot(load);
          const { items, ...paged } = page(rows(data.leads), args);
          return {
            ...meta,
            ...paged,
            leads: items.map((l) => ({
              id: text(l.id),
              pipelineId: text(l.pipelineId),
              stageId: text(l.stageId),
              title: text(l.title),
              value: num(l.value),
              status: text(l.status),
              createdAt: text(l.createdAt),
              updatedAt: text(l.updatedAt),
            })),
          };
        },
      },
    ],
  };
}
