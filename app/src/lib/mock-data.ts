import type {
  AppDataState,
  ChannelType,
  Contact,
  Conversation,
  Label,
  Lead,
  ReportsData,
} from './types';

// Timestamp acuan statis agar seed state 100% deterministik antara SSR (UTC) dan klien (WIB)
const SEED_REFERENCE_ISO = '2026-12-25T04:27:00.000Z';
const SEED_REFERENCE_MS = Date.parse(SEED_REFERENCE_ISO);
const ID_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const ID_MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const JAKARTA_PARTS_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function getJakartaParts(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = JAKARTA_PARTS_FORMATTER.formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const monthIdx = Math.max(0, Math.min(11, Number(map.month || '1') - 1));
  return {
    day: map.day || '01',
    month: map.month || '01',
    monthShort: ID_MONTHS_SHORT[monthIdx],
    monthLong: ID_MONTHS_LONG[monthIdx],
    year: map.year || '2026',
    hour: map.hour === '24' ? '00' : map.hour || '00',
    minute: map.minute || '00',
  };
}

function isoHoursAgo(hoursAgo: number): string {
  return new Date(SEED_REFERENCE_MS - Math.round(hoursAgo * 3600 * 1000)).toISOString();
}

function defaultWeekSchedule(start = '08:00', end = '17:00', weekendEnabled = false) {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    enabled: day === 0 ? false : day === 6 ? weekendEnabled : true,
    start,
    end,
  }));
}

export function makeClientId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function formatRupiah(amount: number): string {
  const numeric = Math.round(Number(amount) || 0);
  const negative = numeric < 0;
  const formatted = Math.abs(numeric)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}Rp ${formatted}`;
}

export function formatWibTime(iso: string): string {
  try {
    const p = getJakartaParts(iso);
    if (!p) return '-';
    return `${p.hour}:${p.minute} WIB`;
  } catch {
    return '-';
  }
}

export function formatWibHourMin(iso: string): string {
  try {
    const p = getJakartaParts(iso);
    if (!p) return '-';
    return `${p.hour}:${p.minute}`;
  } catch {
    return '-';
  }
}

export function formatWibDateSlash(iso: string): string {
  try {
    const p = getJakartaParts(iso);
    if (!p) return '-';
    return `${p.day}/${p.month}/${p.year}`;
  } catch {
    return '-';
  }
}

export function formatWibDateLong(iso: string): string {
  try {
    const p = getJakartaParts(iso);
    if (!p) return '-';
    return `${p.day} ${p.monthLong} ${p.year}`;
  } catch {
    return '-';
  }
}

export function formatWibDateShort(iso: string): string {
  try {
    const p = getJakartaParts(iso);
    if (!p) return '-';
    return `${p.day} ${p.monthShort}, ${p.hour}:${p.minute} WIB`;
  } catch {
    return '-';
  }
}

export function formatWibConnectedSince(iso: string): string {
  try {
    const p = getJakartaParts(iso);
    if (!p) return '-';
    return `${Number(p.day)} ${p.monthShort} ${p.year}, ${p.hour}.${p.minute} WIB`;
  } catch {
    return '-';
  }
}

export function getInitials(name: string): string {
  const parts = String(name || 'UC')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'UC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function channelBadgeMeta(type: ChannelType): {
  short: string;
  label: string;
  bg: string;
  text: string;
} {
  switch (type) {
    case 'whatsapp':
      return { short: 'WA', label: 'WhatsApp', bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]' };
    case 'whatsapp_api':
      return { short: 'WA API', label: 'WhatsApp API', bg: 'bg-emerald-100', text: 'text-emerald-800' };
    case 'instagram':
      return { short: 'IG', label: 'Instagram DM', bg: 'bg-pink-100', text: 'text-pink-700' };
    case 'facebook':
      return { short: 'FB', label: 'Messenger', bg: 'bg-blue-100', text: 'text-blue-700' };
    case 'webchat':
      return { short: 'WEB', label: 'Webchat', bg: 'bg-sky-100', text: 'text-sky-700' };
    case 'linkchat':
      return { short: 'LINK', label: 'Linkchat', bg: 'bg-green-100', text: 'text-green-800' };
    case 'telegram':
      return { short: 'TG', label: 'Telegram', bg: 'bg-cyan-100', text: 'text-cyan-800' };
    case 'gmail':
      return { short: 'MAIL', label: 'Gmail', bg: 'bg-red-100', text: 'text-red-700' };
  }
}

export function maskSecretClient(value: string): string {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('***')) return trimmed;
  if (trimmed.length <= 4) return '***';
  return `***${trimmed.slice(-4)}`;
}

export function generateLocalAiSuggestion(
  contactName: string,
  lastCustomerText: string,
  businessName = 'Sidiq Roastery (Urus Chat)'
): string {
  const name = contactName || 'Kak';
  const text = (lastCustomerText || '').toLowerCase();
  if (/harga|katalog|berapa|pricelist|paket|hampers/.test(text)) {
    return `Halo ${name}, terima kasih sudah menghubungi ${businessName}. Paket hampers & biji kopi kami mulai Rp95.000 dengan harga spesial untuk pembelian korporat/reseller. Apakah ${name} ingin kami kirimkan daftar lengkap varian beserta estimasi ongkirnya?`;
  }
  if (/invoice|bayar|transfer|qris|rekening/.test(text)) {
    return `Siap ${name}! Invoice resmi beserta QRIS/rekening PT Sidiq Kopi Nusantara segera kami kirimkan ya. Setelah transfer, pesanan langsung masuk antrean pengemasan prioritas hari ini.`;
  }
  if (/rusak|penyok|komplain|salah|retur/.test(text)) {
    return `Mohon maaf atas kendala yang dialami, ${name}. Kami di ${businessName} menjamin penggantian produk baru gratis. Boleh kirimkan foto kondisi produk & nomor pesanan agar tim kami proses hari ini juga?`;
  }
  if (/ongkir|kirim|resi|instant|kurir/.test(text)) {
    return `Halo ${name}, pengiriman dari Jakarta Selatan mendukung kurir Instant (GoSend/GrabExpress) dan reguler JNE/SiCepat. Boleh infokan kecamatan tujuan supaya kami cek estimasi ongkir terbaik?`;
  }
  return `Halo ${name}, terima kasih sudah menghubungi ${businessName}! Pesan Anda sudah kami terima. Ada detail produk, jumlah pesanan, atau jadwal kirim yang ingin kami bantu proses sekarang?`;
}

export function filterConversations(
  conversations: Conversation[],
  contacts: Contact[],
  opts: {
    q?: string;
    tab?: 'all' | 'waiting' | 'assigned' | 'unread' | 'unreplied' | 'resolved';
    channelId?: string;
    labelId?: string;
    agentId?: string;
    sessionId?: string;
  }
): Conversation[] {
  const q = (opts.q || '').trim().toLowerCase();
  const tab = opts.tab || 'all';
  return conversations
    .filter((conv) => {
      const contact = contacts.find((c) => c.id === conv.contactId);
      if (tab === 'waiting' && !conv.waitingRoom) return false;
      if (tab === 'assigned' && !conv.assignedAgentId) return false;
      if (tab === 'unread' && !(conv.unreadCount > 0)) return false;
      if (tab === 'unreplied') {
        const ordered = [...conv.messages].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        const lastPublic = [...ordered].reverse().find((m) => !m.isInternal);
        if (!lastPublic || lastPublic.senderType !== 'customer') return false;
      }
      if (tab === 'resolved' && conv.status !== 'resolved') return false;
      if (opts.channelId && conv.channelId !== opts.channelId && conv.channelType !== opts.channelId) {
        return false;
      }
      if (opts.labelId && !conv.labelIds.includes(opts.labelId)) return false;
      if (opts.agentId && conv.assignedAgentId !== opts.agentId) return false;
      if (opts.sessionId && conv.waSessionId && conv.waSessionId !== opts.sessionId) return false;
      if (q) {
        const hay = [
          contact?.name || '',
          contact?.phone || '',
          contact?.email || '',
          ...conv.messages.map((m) => m.text || ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
}

export function computeReportsFromState(
  state: AppDataState,
  from?: string,
  to?: string
): ReportsData {
  const fromMs = from ? new Date(from).getTime() : 0;
  const toMs = to ? new Date(`${to}T23:59:59.999Z`).getTime() : Number.POSITIVE_INFINITY;
  const inRange = (iso: string) => {
    const t = new Date(iso || 0).getTime();
    if (Number.isNaN(t)) return true;
    return t >= fromMs && t <= toMs;
  };

  const convs = state.conversations.filter((c) => inRange(c.lastMessageAt));
  const leads = state.leads.filter((l) => inRange(l.createdAt));

  let incomingMessages = 0;
  let outgoingMessages = 0;
  let totalResp = 0;
  let respCount = 0;

  for (const c of convs) {
    if (typeof c.firstResponseSeconds === 'number') {
      totalResp += c.firstResponseSeconds;
      respCount += 1;
    }
    for (const m of c.messages) {
      if (m.isInternal) continue;
      if (m.senderType === 'customer') incomingMessages += 1;
      else outgoingMessages += 1;
    }
  }

  const wonLeads = leads.filter((l) => l.status === 'won');

  return {
    kpi: {
      totalConversations: convs.length,
      incomingMessages,
      outgoingMessages,
      avgResponseSeconds: respCount ? Math.round(totalResp / respCount) : 0,
      resolvedTickets: convs.filter((c) => c.status === 'resolved').length,
      pipelineConversionRate: leads.length ? Math.round((wonLeads.length / leads.length) * 100) : 0,
      wonDealValue: wonLeads.reduce((acc, l) => acc + l.value, 0),
    },
    channelPerformance: state.channels.map((ch) => {
      const list = convs.filter((c) => c.channelId === ch.id);
      return {
        channelId: ch.id,
        channelName: ch.name,
        channelType: ch.type,
        conversations: list.length,
        resolved: list.filter((c) => c.status === 'resolved').length,
        messages: list.reduce(
          (acc, c) => acc + c.messages.filter((m) => !m.isInternal).length,
          0
        ),
      };
    }),
    agentPerformance: state.agents.map((ag) => {
      const list = convs.filter((c) => c.assignedAgentId === ag.id);
      const avg = list.length
        ? Math.round(
            list.reduce((acc, c) => acc + (c.firstResponseSeconds || 60), 0) / list.length
          )
        : 0;
      const wonVal = leads
        .filter((l) => l.assignedAgentId === ag.id && l.status === 'won')
        .reduce((acc, l) => acc + l.value, 0);
      return {
        agentId: ag.id,
        agentName: ag.name,
        role: ag.role,
        assigned: list.length,
        resolved: list.filter((c) => c.status === 'resolved').length,
        avgResponseSeconds: avg,
        wonValue: wonVal,
      };
    }),
    pipelineBreakdown: state.pipelines.map((p) => {
      const pLeads = leads.filter((l) => l.pipelineId === p.id);
      return {
        pipelineId: p.id,
        pipelineName: p.name,
        total: pLeads.length,
        open: pLeads.filter((l) => l.status === 'open').length,
        won: pLeads.filter((l) => l.status === 'won').length,
        lost: pLeads.filter((l) => l.status === 'lost').length,
        totalValue: pLeads.reduce((acc, l) => acc + l.value, 0),
        wonValue: pLeads.filter((l) => l.status === 'won').reduce((acc, l) => acc + l.value, 0),
      };
    }),
    waTemplateInsights: state.waTemplates.map((t) => ({
      id: t.id,
      name: t.name,
      status: t.status,
      category: t.category,
      insights: t.insights,
    })),
  };
}

export function buildContactsCsv(contacts: Contact[], labels: Label[]): string {
  const esc = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = ['Nama,Telepon,Email,Saluran,Label,Catatan,Alamat,Tanggal Lahir,Perusahaan,Jabatan'];
  for (const c of contacts) {
    const lbls = c.labelIds
      .map((id) => labels.find((l) => l.id === id)?.name || id)
      .join(';');
    lines.push(
      [
        c.name,
        c.phone,
        c.email,
        c.channelType,
        lbls,
        c.notes,
        c.alamat || '',
        c.tanggalLahir || '',
        c.perusahaan || '',
        c.jabatan || '',
      ]
        .map((v) => esc(v || ''))
        .join(',')
    );
  }
  return lines.join('\r\n');
}

export function parseContactsCsv(csvText: string, state: AppDataState): Contact[] {
  const lines = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const startIdx = /^(nama|name)[,;]/i.test(lines[0]) ? 1 : 0;
  const now = new Date().toISOString();
  const created: Contact[] = [];

  for (let i = startIdx; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const name = cols[0] || '';
    const phone = cols[1] || '';
    if (!name && !phone) continue;
    const email = cols[2] || '';
    const chHint = (cols[3] || '').toLowerCase();
    const ch =
      state.channels.find((c) => c.type === chHint || c.name.toLowerCase().includes(chHint)) ||
      state.channels[0];
    const lblNames = (cols[4] || '')
      .split(/[;|]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const labelIds = state.labels
      .filter((l) => lblNames.includes(l.name.toLowerCase()))
      .map((l) => l.id);

    created.push({
      id: makeClientId('cnt'),
      name: name || phone,
      phone,
      email,
      channelId: ch.id,
      channelType: ch.type,
      labelIds,
      notes: cols[5] || '',
      alamat: cols[6] || '',
      tanggalLahir: cols[7] || '',
      perusahaan: cols[8] || '',
      jabatan: cols[9] || '',
      lastActiveAt: now,
      createdAt: now,
    });
  }
  return created;
}

export function computeBroadcastTargetCount(
  contacts: Contact[],
  labelIds: string[],
  excludeLabelIds: string[]
): number {
  const inc = new Set(labelIds);
  const exc = new Set(excludeLabelIds);
  return contacts.filter((c) => {
    if (exc.size > 0 && c.labelIds.some((l) => exc.has(l))) return false;
    if (inc.size === 0) return true;
    return c.labelIds.some((l) => inc.has(l));
  }).length;
}

export function computePipelineKpi(leads: Lead[], pipelineId: string, from?: string, to?: string) {
  const fromMs = from ? new Date(from).getTime() : 0;
  const toMs = to ? new Date(`${to}T23:59:59.999Z`).getTime() : Number.POSITIVE_INFINITY;
  const filtered = leads.filter((l) => {
    if (pipelineId && l.pipelineId !== pipelineId) return false;
    const t = new Date(l.createdAt).getTime();
    if (!Number.isNaN(t) && (t < fromMs || t > toMs)) return false;
    return true;
  });
  return {
    total: filtered.length,
    open: filtered.filter((l) => l.status === 'open').length,
    won: filtered.filter((l) => l.status === 'won').length,
    lost: filtered.filter((l) => l.status === 'lost').length,
    estimatedValue: filtered.reduce((acc, l) => acc + l.value, 0),
    filteredLeads: filtered,
  };
}

export function createInitialMockState(): AppDataState {
  // Data awal bersih: tanpa kontak, percakapan, lead, kampanye, atau channel demo.
  return {
    agents: [
      { id: 'agent-1', name: 'Admin', role: 'Admin & Supervisor', email: '', avatar: 'AD', online: true },
    ],
    labels: [
      { id: 'lbl-vip', name: 'VIP', color: '#A66E43' },
      { id: 'lbl-reseller', name: 'Reseller', color: '#6D4C41' },
      { id: 'lbl-payment', name: 'Menunggu Bayar', color: '#D97706' },
      { id: 'lbl-complaint', name: 'Komplain', color: '#B91C1C' },
      { id: 'lbl-promo', name: 'Promo', color: '#047857' },
      { id: 'lbl-followup', name: 'Follow Up', color: '#1D4ED8' },
    ],
    channels: [
      { id: 'ch-wa-1', type: 'whatsapp', name: 'WhatsApp', identifier: '', status: 'disconnected' },
    ],
    waSessions: [
      { id: 'wa-cs-utama', name: 'WhatsApp CS', phone: '', status: 'disconnected', updatedAt: new Date().toISOString() },
    ],
    contacts: [],
    conversations: [],
    pipelines: [
      {
        id: 'pipe-sales',
        name: 'Pipeline Penjualan',
        description: 'Pelacakan prospek dan pesanan.',
        stages: [
          { id: 'stg-1', name: 'Prospek Baru', color: '#8D5A34' },
          { id: 'stg-2', name: 'Kualifikasi', color: '#A66E43' },
          { id: 'stg-3', name: 'Penawaran Dikirim', color: '#C69763' },
          { id: 'stg-4', name: 'Negosiasi', color: '#6D4C41' },
          { id: 'stg-5', name: 'Closing', color: '#3E2723' },
        ],
      },
    ],
    leads: [],
    campaigns: [],
    autoResponse: {
      timezone: 'Asia/Jakarta',
      online: { enabled: false, message: 'Halo! Terima kasih telah menghubungi kami. Tim kami segera membalas pesan Anda.', schedule: defaultWeekSchedule('08:00', '17:00') },
      offline: { enabled: false, message: 'Halo! Saat ini kami berada di luar jam operasional. Silakan tinggalkan pesan, kami akan balas secepatnya.', schedule: defaultWeekSchedule('17:01', '07:59') },
    },
    chatAutomations: [],
    chatbots: [],
    quickReplies: [],
    waTemplates: [],
    interactiveMessages: [],
    aiSettings: {
      enabled: true,
      primaryModel: 'gemini-3.5-flash-lite',
      fallbackModel: 'gemini-3.5-flash',
      businessName: 'Urus Chat',
      persona: 'Asisten CS ramah berbahasa Indonesia yang sopan dan cepat tanggap.',
      tone: 'ramah-profesional',
      autoSuggest: true,
    },
    channelCredentials: {
      whatsappCloud: { enabled: false, phoneNumberId: '', wabaId: '', accessToken: '', verifyToken: '', appSecret: '', displayNumber: '', hasSecret: false },
      instagramDm: { enabled: false, accountId: '', username: '', accessToken: '', verifyToken: '', hasSecret: false },
      facebookMessenger: { enabled: false, pageId: '', pageName: '', pageAccessToken: '', verifyToken: '', hasSecret: false },
      webchat: { enabled: false, widgetTitle: 'Urus Chat Live Support', allowedOrigins: '', webhookSecret: '', apiKey: '', hasSecret: false },
      linkchat: { enabled: false, slug: '', greeting: 'Halo! Silakan chat langsung bersama tim kami.', apiKey: '', hasSecret: false },
      telegram: { enabled: false, botUsername: '', accessToken: '', hasSecret: false },
      gmail: { enabled: false, email: '', appSecret: '', hasSecret: false },
    },
    geminiConfigured: false,
  };
}
