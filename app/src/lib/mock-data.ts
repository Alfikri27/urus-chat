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
        const lastPublic = [...conv.messages].reverse().find((m) => !m.isInternal);
        if (!lastPublic || lastPublic.senderType !== 'customer') return false;
      }
      if (tab === 'resolved' && conv.status !== 'resolved') return false;
      if (opts.channelId && conv.channelId !== opts.channelId && conv.channelType !== opts.channelId) {
        return false;
      }
      if (opts.labelId && !conv.labelIds.includes(opts.labelId)) return false;
      if (opts.agentId && conv.assignedAgentId !== opts.agentId) return false;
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
  return {
    agents: [
      { id: 'agent-1', name: 'Sidiq Rahman', role: 'Admin & Supervisor', email: 'sidiq@uruschat.id', avatar: 'SR', online: true },
      { id: 'agent-2', name: 'Nadia Putri', role: 'CS Senior', email: 'nadia@uruschat.id', avatar: 'NP', online: true },
      { id: 'agent-3', name: 'Bima Pratama', role: 'Sales Executive', email: 'bima@uruschat.id', avatar: 'BP', online: true },
      { id: 'agent-4', name: 'Raka Wijaya', role: 'CS Support', email: 'raka@uruschat.id', avatar: 'RW', online: false },
    ],
    labels: [
      { id: 'lbl-vip', name: 'VIP', color: '#A66E43' },
      { id: 'lbl-reseller', name: 'Reseller', color: '#6D4C41' },
      { id: 'lbl-payment', name: 'Menunggu Bayar', color: '#D97706' },
      { id: 'lbl-complaint', name: 'Komplain', color: '#B91C1C' },
      { id: 'lbl-promo', name: 'Promo Hampers', color: '#047857' },
      { id: 'lbl-followup', name: 'Follow Up', color: '#1D4ED8' },
    ],
    channels: [
      { id: 'ch-wa-1', type: 'whatsapp', name: 'WhatsApp Utama (CS)', identifier: '+62 812-8800-1122', status: 'connected' },
      { id: 'ch-wa-api', type: 'whatsapp_api', name: 'WhatsApp Cloud API', identifier: '+62 811-9000-3344', status: 'connected' },
      { id: 'ch-ig', type: 'instagram', name: 'Instagram DM', identifier: '@sidiqroastery.id', status: 'connected' },
      { id: 'ch-fb', type: 'facebook', name: 'Facebook Messenger', identifier: 'Sidiq Roastery Official', status: 'connected' },
      { id: 'ch-web', type: 'webchat', name: 'Webchat Website', identifier: 'uruschat.id', status: 'connected' },
    ],
    waSessions: [
      { id: 'wa-cs-utama', name: 'WA CS Utama', phone: '+62 812-8800-1122', status: 'disconnected', updatedAt: isoHoursAgo(1) },
      { id: 'wa-sales-b2b', name: 'WA Sales B2B', phone: '+62 813-7700-4455', status: 'disconnected', updatedAt: isoHoursAgo(4) },
    ],
    contacts: [
      {
        id: 'cnt-1',
        name: 'Ayu Kartika',
        phone: '+62 812-3456-7890',
        email: 'ayu.kartika@kafeindah.co.id',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        labelIds: ['lbl-vip', 'lbl-reseller'],
        notes: 'Owner Kafe Indah Bandung, rutin pesan biji kopi Arabika Gayo 25kg/bulan.',
        alamat: 'Jl. Dago No. 42, Bandung',
        tanggalLahir: '1992-05-14',
        perusahaan: 'Kafe Indah Bandung',
        jabatan: 'Founder & Owner',
        lastActiveAt: isoHoursAgo(0.2),
        createdAt: isoHoursAgo(120),
      },
      {
        id: 'cnt-2',
        name: 'Dimas Setiawan',
        phone: '+62 857-9012-3344',
        email: 'dimas.setiawan@gmail.com',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        labelIds: ['lbl-payment'],
        notes: 'Order 15 box Hampers Kopi Sidiq Signature untuk klien kantor.',
        alamat: 'Mega Kuningan, Jakarta Selatan',
        tanggalLahir: '1990-08-22',
        perusahaan: 'PT Karya Mandiri Digital',
        jabatan: 'Operations Manager',
        lastActiveAt: isoHoursAgo(0.5),
        createdAt: isoHoursAgo(96),
      },
      {
        id: 'cnt-3',
        name: 'Clara Wijaya',
        phone: '+62 818-2211-9988',
        email: 'clara@studioarca.id',
        channelId: 'ch-ig',
        channelType: 'instagram',
        labelIds: ['lbl-promo', 'lbl-followup'],
        notes: 'Tertarik paket custom sleeve hampers untuk event akhir tahun.',
        alamat: 'Kemang Timur No. 18, Jakarta',
        tanggalLahir: '1995-11-03',
        perusahaan: 'Studio Arca Creative',
        jabatan: 'Brand Director',
        lastActiveAt: isoHoursAgo(1.1),
        createdAt: isoHoursAgo(72),
      },
      {
        id: 'cnt-4',
        name: 'Hendra Gunawan',
        phone: '+62 811-4455-6677',
        email: 'hendra@mitrahotel.id',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        labelIds: ['lbl-reseller', 'lbl-vip'],
        notes: 'Procurement Hotel Nusantara Jakarta, negosiasi kontrak supply 6 bulan.',
        alamat: 'Jl. Sudirman Kav. 52, Jakarta',
        tanggalLahir: '1986-02-19',
        perusahaan: 'Hotel Nusantara Group',
        jabatan: 'Head of Procurement',
        lastActiveAt: isoHoursAgo(2.3),
        createdAt: isoHoursAgo(150),
      },
      {
        id: 'cnt-5',
        name: 'Siti Nurhaliza',
        phone: '+62 821-6677-8899',
        email: 'siti.nur@tokokue.id',
        channelId: 'ch-fb',
        channelType: 'facebook',
        labelIds: ['lbl-complaint'],
        notes: 'Paket datang dengan 1 kaleng penyok, butuh penggantian cepat.',
        alamat: 'Jl. Margonda Raya No. 88, Depok',
        tanggalLahir: '1994-07-09',
        perusahaan: 'Toko Kue Manis',
        jabatan: 'Pemilik Usaha',
        lastActiveAt: isoHoursAgo(3.2),
        createdAt: isoHoursAgo(60),
      },
      {
        id: 'cnt-6',
        name: 'Reza Mahendra',
        phone: '+62 878-1122-3344',
        email: 'reza.mahendra@startupku.id',
        channelId: 'ch-web',
        channelType: 'webchat',
        labelIds: ['lbl-followup'],
        notes: 'Tanya paket langganan kopi pantry kantor 40 karyawan.',
        alamat: 'BSD Green Office Park, Tangerang',
        tanggalLahir: '1993-03-27',
        perusahaan: 'Startupku Teknologi',
        jabatan: 'People & Workplace Lead',
        lastActiveAt: isoHoursAgo(4.5),
        createdAt: isoHoursAgo(40),
      },
      {
        id: 'cnt-7',
        name: 'Putri Wulandari',
        phone: '+62 813-5566-7788',
        email: 'putri.wulandari@gmail.com',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        labelIds: ['lbl-promo'],
        notes: 'Repeat buyer retail 3x, suka varian Toraja & House Blend.',
        alamat: 'Bintaro Sektor 9, Tangerang Selatan',
        tanggalLahir: '1997-12-01',
        perusahaan: 'Freelance Designer',
        jabatan: 'UI/UX Designer',
        lastActiveAt: isoHoursAgo(8),
        createdAt: isoHoursAgo(200),
      },
      {
        id: 'cnt-8',
        name: 'Fajar Nugroho',
        phone: '+62 819-3344-5566',
        email: 'fajar@kedainugroho.com',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        labelIds: ['lbl-reseller'],
        notes: 'Calon reseller area Surabaya Timur, minta katalog & sampel.',
        alamat: 'Jl. Dharmahusada No. 110, Surabaya',
        tanggalLahir: '1991-09-15',
        perusahaan: 'Kedai Nugroho',
        jabatan: 'Owner & Roaster',
        lastActiveAt: isoHoursAgo(14),
        createdAt: isoHoursAgo(180),
      },
    ],
    conversations: [
      {
        id: 'conv-1',
        contactId: 'cnt-1',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        status: 'open',
        assignedAgentId: 'agent-2',
        waitingRoom: false,
        unreadCount: 2,
        labelIds: ['lbl-vip', 'lbl-reseller'],
        lastMessageAt: isoHoursAgo(0.2),
        firstResponseSeconds: 45,
        messages: [
          {
            id: 'msg-101',
            senderType: 'customer',
            senderName: 'Ayu Kartika',
            type: 'text',
            text: 'Halo Kak Nadia, stok Arabika Gayo Wash 25kg untuk pengiriman Jumat ready ya?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.8),
          },
          {
            id: 'msg-102',
            senderType: 'agent',
            senderName: 'Nadia Putri',
            type: 'text',
            text: 'Halo Kak Ayu! Ready kak, fresh roast hari Rabu besok. Mau sekalian tambah House Blend Sidiq 5kg seperti bulan lalu?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.6),
          },
          {
            id: 'msg-103',
            senderType: 'agent',
            senderName: 'Nadia Putri',
            type: 'text',
            text: 'Catatan tim gudang: Kak Ayu klien VIP, pastikan batch roasting medium-light dan sertakan invoice cetak.',
            status: 'sent',
            isInternal: true,
            createdAt: isoHoursAgo(0.5),
          },
          {
            id: 'msg-104',
            senderType: 'customer',
            senderName: 'Ayu Kartika',
            type: 'media',
            text: 'Ini PO resmi dari Kafe Indah ya kak, tolong dicek dulu totalnya.',
            media: {
              kind: 'document',
              filename: 'PO-KafeIndah-Desember.pdf',
              sizeLabel: '420 KB',
              url: '#doc-po-kafeindah',
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.25),
          },
          {
            id: 'msg-105',
            senderType: 'customer',
            senderName: 'Ayu Kartika',
            type: 'text',
            text: 'Kalau bisa kirim invoice QRIS/BCA hari ini biar langsung kami transfer ya.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.2),
          },
        ],
      },
      {
        id: 'conv-2',
        contactId: 'cnt-2',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        status: 'open',
        assignedAgentId: null,
        waitingRoom: true,
        unreadCount: 1,
        labelIds: ['lbl-payment'],
        lastMessageAt: isoHoursAgo(0.5),
        firstResponseSeconds: 90,
        messages: [
          {
            id: 'msg-201',
            senderType: 'customer',
            senderName: 'Dimas Setiawan',
            type: 'text',
            text: 'Selamat siang, untuk 15 box Hampers Kopi Sidiq Signature apakah masih bisa kirim besok ke Kuningan Jakarta?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.9),
          },
          {
            id: 'msg-202',
            senderType: 'agent',
            senderName: 'Bot Urus Chat',
            type: 'interactive',
            text: 'Terima kasih sudah menghubungi Sidiq Roastery! Silakan pilih layanan cepat di bawah ini:',
            interactive: {
              kind: 'button',
              title: 'Layanan Cepat Hampers',
              body: 'Pilih opsi agar tim kami langsung memproses pesanan Anda:',
              footer: 'Sidiq Roastery Official',
              buttons: [
                { id: 'btn-1', label: 'Cek Stok Hampers' },
                { id: 'btn-2', label: 'Minta Invoice' },
                { id: 'btn-3', label: 'Hubungi Sales' },
              ],
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.85),
          },
          {
            id: 'msg-203',
            senderType: 'customer',
            senderName: 'Dimas Setiawan',
            type: 'text',
            text: 'Minta Invoice ya, nanti pakai kurir instant mobil.',
            status: 'delivered',
            isInternal: false,
            createdAt: isoHoursAgo(0.5),
          },
        ],
      },
      {
        id: 'conv-3',
        contactId: 'cnt-3',
        channelId: 'ch-ig',
        channelType: 'instagram',
        status: 'open',
        assignedAgentId: 'agent-3',
        waitingRoom: false,
        unreadCount: 1,
        labelIds: ['lbl-promo', 'lbl-followup'],
        lastMessageAt: isoHoursAgo(1.1),
        firstResponseSeconds: 120,
        messages: [
          {
            id: 'msg-301',
            senderType: 'customer',
            senderName: 'Clara Wijaya',
            type: 'media',
            text: 'Kak, mau tanya paket hampers custom logo seperti postingan ini untuk 50 box kena berapa ya?',
            media: {
              kind: 'image',
              filename: 'referensi-hampers-sidiq.jpg',
              sizeLabel: '1.1 MB',
              url: '/logo-urus-chat.svg',
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(1.4),
          },
          {
            id: 'msg-302',
            senderType: 'agent',
            senderName: 'Bima Pratama',
            type: 'text',
            text: 'Halo Kak Clara! Untuk 50 box custom sleeve & kartu ucapan harga spesial Rp165.000/box sudah termasuk desain free revisi 2x.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(1.2),
          },
          {
            id: 'msg-303',
            senderType: 'customer',
            senderName: 'Clara Wijaya',
            type: 'text',
            text: 'Menarik banget kak! Boleh kirim pilihan isi varian kopinya?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(1.1),
          },
        ],
      },
      {
        id: 'conv-4',
        contactId: 'cnt-4',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        status: 'pending',
        assignedAgentId: 'agent-3',
        waitingRoom: false,
        unreadCount: 0,
        labelIds: ['lbl-reseller', 'lbl-vip'],
        lastMessageAt: isoHoursAgo(2.3),
        firstResponseSeconds: 60,
        messages: [
          {
            id: 'msg-401',
            senderType: 'customer',
            senderName: 'Hendra Gunawan',
            type: 'text',
            text: 'Pak Bima, draft kontrak supply kopi untuk 3 cabang Hotel Nusantara sudah kami teruskan ke finance.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(2.6),
          },
          {
            id: 'msg-402',
            senderType: 'agent',
            senderName: 'Bima Pratama',
            type: 'text',
            text: 'Siap Pak Hendra, terima kasih banyak. Jika tim finance butuh NPWP atau katalog tambahan silakan kabari ya Pak.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(2.3),
          },
        ],
      },
      {
        id: 'conv-5',
        contactId: 'cnt-5',
        channelId: 'ch-fb',
        channelType: 'facebook',
        status: 'open',
        assignedAgentId: null,
        waitingRoom: true,
        unreadCount: 2,
        labelIds: ['lbl-complaint'],
        lastMessageAt: isoHoursAgo(3.2),
        firstResponseSeconds: 180,
        messages: [
          {
            id: 'msg-501',
            senderType: 'customer',
            senderName: 'Siti Nurhaliza',
            type: 'text',
            text: 'Halo admin, pesanan #UC-8841 baru saja sampai tapi 1 kaleng kopi penyok di bagian tutupnya.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(3.3),
          },
          {
            id: 'msg-502',
            senderType: 'customer',
            senderName: 'Siti Nurhaliza',
            type: 'media',
            text: 'Saya lampirkan rekaman suara kronologi penerimaan paketnya ya.',
            media: {
              kind: 'audio',
              filename: 'voice-note-siti.ogg',
              sizeLabel: '0:28',
              url: '#audio-note',
            },
            status: 'delivered',
            isInternal: false,
            createdAt: isoHoursAgo(3.2),
          },
        ],
      },
      {
        id: 'conv-6',
        contactId: 'cnt-6',
        channelId: 'ch-web',
        channelType: 'webchat',
        status: 'open',
        assignedAgentId: 'agent-1',
        waitingRoom: false,
        unreadCount: 0,
        labelIds: ['lbl-followup'],
        lastMessageAt: isoHoursAgo(4.5),
        firstResponseSeconds: 55,
        messages: [
          {
            id: 'msg-601',
            senderType: 'customer',
            senderName: 'Reza Mahendra',
            type: 'text',
            text: 'Halo, apakah ada paket berlangganan biji kopi bulanan + pinjam mesin espresso untuk kantor 40 orang?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(4.8),
          },
          {
            id: 'msg-602',
            senderType: 'agent',
            senderName: 'Sidiq Rahman',
            type: 'interactive',
            text: 'Halo Kak Reza! Ada paket Office Coffee Subscription kami. Silakan lihat daftar paketnya:',
            interactive: {
              kind: 'list',
              title: 'Paket Office Coffee Sidiq',
              body: 'Termasuk maintenance rutin & pengiriman fresh roast setiap 2 minggu.',
              footer: 'Pilih paket untuk detail penawaran',
              buttonText: 'Lihat Paket',
              sections: [
                {
                  title: 'Paket Kantor',
                  rows: [
                    { id: 'pkg-s', title: 'Starter Office (20-40 org)', description: 'Rp2.450.000/bulan - 6kg biji kopi + mesin otomatis' },
                    { id: 'pkg-m', title: 'Growth Office (40-80 org)', description: 'Rp4.200.000/bulan - 12kg biji kopi + maintenance' },
                  ],
                },
              ],
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(4.5),
          },
        ],
      },
      {
        id: 'conv-7',
        contactId: 'cnt-7',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        status: 'resolved',
        assignedAgentId: 'agent-2',
        waitingRoom: false,
        unreadCount: 0,
        labelIds: ['lbl-promo'],
        lastMessageAt: isoHoursAgo(8),
        firstResponseSeconds: 40,
        messages: [
          {
            id: 'msg-701',
            senderType: 'customer',
            senderName: 'Putri Wulandari',
            type: 'text',
            text: 'Paket Toraja & House Blend sudah sampai dengan aman dan wangi banget! Makasih kak.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(8.2),
          },
          {
            id: 'msg-702',
            senderType: 'agent',
            senderName: 'Nadia Putri',
            type: 'text',
            text: 'Terima kasih banyak Kak Putri! Selamat menikmati kopinya, ditunggu pesanan berikutnya ya.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(8),
          },
        ],
      },
    ],
    pipelines: [
      {
        id: 'pipe-sales',
        name: 'Pipeline Penjualan B2B & Hampers',
        description: 'Pelacakan prospek korporat, kafe, dan pesanan hampers jumlah besar.',
        stages: [
          { id: 'stg-1', name: 'Prospek Baru', color: '#8D5A34' },
          { id: 'stg-2', name: 'Kualifikasi', color: '#A66E43' },
          { id: 'stg-3', name: 'Penawaran Dikirim', color: '#C69763' },
          { id: 'stg-4', name: 'Negosiasi', color: '#6D4C41' },
          { id: 'stg-5', name: 'Closing', color: '#3E2723' },
        ],
      },
      {
        id: 'pipe-reseller',
        name: 'Onboarding Reseller & Kemitraan',
        description: 'Alur aktivasi mitra reseller baru di seluruh Indonesia.',
        stages: [
          { id: 'rstg-1', name: 'Pendaftaran', color: '#8D5A34' },
          { id: 'rstg-2', name: 'Review & Sampel', color: '#C69763' },
          { id: 'rstg-3', name: 'Order Perdana', color: '#6D4C41' },
          { id: 'rstg-4', name: 'Mitra Aktif', color: '#3E2723' },
        ],
      },
    ],
    leads: [
      {
        id: 'lead-1',
        pipelineId: 'pipe-sales',
        stageId: 'stg-5',
        contactId: 'cnt-1',
        conversationId: 'conv-1',
        title: 'Repeat PO Arabika Gayo 25kg - Kafe Indah',
        value: 6750000,
        status: 'won',
        assignedAgentId: 'agent-2',
        notes: 'PO diterima, jadwal kirim Jumat.',
        createdAt: isoHoursAgo(48),
        updatedAt: isoHoursAgo(0.2),
      },
      {
        id: 'lead-2',
        pipelineId: 'pipe-sales',
        stageId: 'stg-3',
        contactId: 'cnt-2',
        conversationId: 'conv-2',
        title: '15 Box Hampers Signature - Dimas',
        value: 2850000,
        status: 'open',
        assignedAgentId: 'agent-2',
        notes: 'Menunggu kirim invoice dan transfer.',
        createdAt: isoHoursAgo(18),
        updatedAt: isoHoursAgo(0.5),
      },
      {
        id: 'lead-3',
        pipelineId: 'pipe-sales',
        stageId: 'stg-2',
        contactId: 'cnt-3',
        conversationId: 'conv-3',
        title: '50 Box Custom Hampers Studio Arca',
        value: 8250000,
        status: 'open',
        assignedAgentId: 'agent-3',
        notes: 'Butuh kirim daftar pilihan varian kopi.',
        createdAt: isoHoursAgo(24),
        updatedAt: isoHoursAgo(1.1),
      },
      {
        id: 'lead-4',
        pipelineId: 'pipe-sales',
        stageId: 'stg-4',
        contactId: 'cnt-4',
        conversationId: 'conv-4',
        title: 'Kontrak Supply 6 Bulan Hotel Nusantara',
        value: 36000000,
        status: 'open',
        assignedAgentId: 'agent-3',
        notes: 'Review final di divisi finance hotel.',
        createdAt: isoHoursAgo(96),
        updatedAt: isoHoursAgo(2.3),
      },
      {
        id: 'lead-5',
        pipelineId: 'pipe-sales',
        stageId: 'stg-1',
        contactId: 'cnt-6',
        conversationId: 'conv-6',
        title: 'Office Subscription Startupku (40 org)',
        value: 2450000,
        status: 'open',
        assignedAgentId: 'agent-1',
        notes: 'Sudah dikirim daftar paket via Webchat.',
        createdAt: isoHoursAgo(6),
        updatedAt: isoHoursAgo(4.5),
      },
      {
        id: 'lead-6',
        pipelineId: 'pipe-reseller',
        stageId: 'rstg-2',
        contactId: 'cnt-8',
        conversationId: null,
        title: 'Reseller Surabaya Timur - Kedai Nugroho',
        value: 4500000,
        status: 'open',
        assignedAgentId: 'agent-3',
        notes: 'Paket sampel 3 varian sudah dikirim via JNE.',
        createdAt: isoHoursAgo(72),
        updatedAt: isoHoursAgo(14),
      },
      {
        id: 'lead-7',
        pipelineId: 'pipe-reseller',
        stageId: 'rstg-4',
        contactId: 'cnt-1',
        conversationId: 'conv-1',
        title: 'Kemitraan Roastery Bandung',
        value: 15000000,
        status: 'won',
        assignedAgentId: 'agent-1',
        notes: 'Aktif berlangganan bulanan.',
        createdAt: isoHoursAgo(240),
        updatedAt: isoHoursAgo(20),
      },
    ],
    campaigns: [
      {
        id: 'cmp-1',
        title: 'Promo Early Bird Hampers Akhir Tahun',
        channelId: 'ch-wa-api',
        templateId: 'watpl-1',
        message: 'Halo {{nama}}, nikmati diskon 15% untuk pemesanan Hampers Kopi Sidiq Signature sebelum tanggal 28!',
        labelIds: ['lbl-vip', 'lbl-promo'],
        excludeLabelIds: ['lbl-complaint'],
        broadcastTime: '2026-12-26 09:00 WIB',
        delaySeconds: 8,
        dryRun: true,
        status: 'sent',
        stats: { totalTarget: 42, sentCount: 42, deliveredCount: 40, readCount: 34 },
        createdAt: isoHoursAgo(48),
      },
      {
        id: 'cmp-2',
        title: 'Update Stok Fresh Roast Gayo & Toraja',
        channelId: 'ch-wa-1',
        templateId: '',
        message: 'Fresh roast minggu ini sudah turun! Arabika Gayo, Toraja Sapan, dan House Blend siap kirim untuk mitra reseller.',
        labelIds: ['lbl-reseller'],
        excludeLabelIds: [],
        broadcastTime: '2026-12-27 10:30 WIB',
        delaySeconds: 12,
        dryRun: true,
        status: 'pending',
        stats: { totalTarget: 18, sentCount: 0, deliveredCount: 0, readCount: 0 },
        createdAt: isoHoursAgo(12),
      },
      {
        id: 'cmp-3',
        title: 'Simulasi Follow-up Keranjang & Invoice',
        channelId: 'ch-wa-api',
        templateId: 'watpl-2',
        message: 'Halo {{nama}}, pesanan Anda masih tersimpan. Selesaikan pembayaran hari ini agar langsung masuk antrean kirim.',
        labelIds: ['lbl-payment'],
        excludeLabelIds: ['lbl-complaint'],
        broadcastTime: '2026-12-25 14:00 WIB',
        delaySeconds: 10,
        dryRun: true,
        status: 'simulated',
        stats: { totalTarget: 5, sentCount: 5, deliveredCount: 5, readCount: 0 },
        createdAt: isoHoursAgo(3),
      },
    ],
    autoResponse: {
      timezone: 'Asia/Jakarta',
      online: {
        enabled: true,
        message: 'Halo! Terima kasih telah menghubungi Sidiq Roastery melalui Urus Chat. Tim CS kami sedang online dan segera membalas pesan Anda dalam 1-3 menit.',
        schedule: defaultWeekSchedule('08:00', '17:00', true),
      },
      offline: {
        enabled: true,
        message: 'Halo! Saat ini tim kami berada di luar jam operasional (Senin-Sabtu 08:00-17:00 WIB). Silakan tinggalkan pesan Anda, kami akan balas paling awal besok pagi.',
        schedule: defaultWeekSchedule('17:01', '07:59', true),
      },
    },
    chatAutomations: [
      {
        id: 'auto-1',
        name: 'Sambutan Prospek Reseller Baru',
        channelIds: ['ch-wa-1', 'ch-wa-api'],
        triggerType: 'keyword',
        keywords: ['reseller', 'agen', 'grosir'],
        isActive: true,
        messages: [
          { id: 'am-1', delaySeconds: 2, text: 'Halo! Terima kasih tertarik menjadi Mitra Reseller Sidiq Roastery.' },
          { id: 'am-2', delaySeconds: 10, text: 'Berikut syarat ringkas: minimal order perdana 20 pcs dengan margin hingga 30%. Boleh info kota domisili Anda?' },
        ],
      },
      {
        id: 'auto-2',
        name: 'Follow-up Pengiriman & Resi',
        channelIds: ['ch-wa-api', 'ch-ig'],
        triggerType: 'keyword',
        keywords: ['resi', 'paket', 'ongkir'],
        isActive: true,
        messages: [
          { id: 'am-3', delaySeconds: 3, text: 'Untuk pengecekan ongkir atau nomor resi, silakan kirimkan nomor pesanan (#UC-xxxx) atau kecamatan tujuan Anda ya.' },
        ],
      },
      {
        id: 'auto-3',
        name: 'Survei Kepuasan Setelah Selesai',
        channelIds: ['ch-wa-1', 'ch-web'],
        triggerType: 'resolved',
        keywords: [],
        isActive: false,
        messages: [
          { id: 'am-4', delaySeconds: 30, text: 'Terima kasih sudah berbelanja di Sidiq Roastery! Beri nilai 1-5 untuk pelayanan kami hari ini ya.' },
        ],
      },
    ],
    chatbots: [
      {
        id: 'bot-1',
        name: 'Asisten Katalog & Harga Otomatis',
        channelIds: ['ch-wa-1', 'ch-wa-api', 'ch-ig'],
        isActive: true,
        createdBy: 'Sidiq Rahman',
        updatedAt: isoHoursAgo(6),
        triggers: [
          {
            id: 'trg-1',
            type: 'chat-in',
            matchMode: 'contains',
            keywords: ['katalog', 'harga', 'pricelist', 'hampers'],
            labelIds: [],
          },
          {
            id: 'trg-2',
            type: 'interactive-message',
            matchMode: 'exact',
            keywords: ['Cek Stok Hampers'],
            labelIds: [],
          },
        ],
        actions: [
          { id: 'act-1', type: 'send-interactive', value: 'int-1', label: 'Kirim Menu Layanan Cepat Hampers' },
          { id: 'act-2', type: 'add-label', value: 'lbl-promo', label: 'Tambahkan label Promo Hampers' },
        ],
      },
      {
        id: 'bot-2',
        name: 'Eskalasi Komplain Prioritas',
        channelIds: ['ch-wa-1', 'ch-fb', 'ch-web'],
        isActive: true,
        createdBy: 'Nadia Putri',
        updatedAt: isoHoursAgo(18),
        triggers: [
          {
            id: 'trg-3',
            type: 'last-message-customer',
            matchMode: 'contains',
            keywords: ['rusak', 'penyok', 'komplain', 'salah kirim'],
            labelIds: [],
          },
        ],
        actions: [
          { id: 'act-3', type: 'add-label', value: 'lbl-complaint', label: 'Tandai Komplain' },
          { id: 'act-4', type: 'assign-agent', value: 'agent-1', label: 'Tugaskan ke Supervisor Sidiq' },
          { id: 'act-5', type: 'send-text', value: 'Mohon maaf atas kendalanya. Laporan Anda kami prioritaskan dan supervisor kami segera menghubungi Anda.', label: 'Kirim balasan empati' },
        ],
      },
      {
        id: 'bot-3',
        name: 'AI Copilot Sales B2B 24 Jam',
        channelIds: ['ch-web', 'ch-wa-api'],
        isActive: false,
        createdBy: 'Bima Pratama',
        updatedAt: isoHoursAgo(36),
        triggers: [
          {
            id: 'trg-4',
            type: 'pipelead',
            matchMode: 'contains',
            keywords: ['kontrak', 'kantor', 'subscription'],
            labelIds: ['lbl-reseller'],
          },
        ],
        actions: [
          { id: 'act-6', type: 'ai-copilot', value: 'gemini-3.5-flash-lite', label: 'Jawab cerdas dengan AI Gemini' },
          { id: 'act-7', type: 'move-pipeline', value: 'pipe-sales:stg-2', label: 'Pindahkan ke stage Kualifikasi' },
        ],
      },
    ],
    quickReplies: [
      { id: 'qr-1', alias: '/salam', title: 'Sapaan Ramah', text: 'Halo Kak! Selamat datang di Sidiq Roastery. Ada varian kopi atau paket hampers yang sedang dicari hari ini?' },
      { id: 'qr-2', alias: '/katalog', title: 'Ringkasan Katalog', text: 'Berikut produk favorit kami: 1) Arabika Gayo 250g Rp95.000, 2) Toraja Sapan 250g Rp98.000, 3) Hampers Signature Box Rp185.000. Mau kami kirim foto detailnya?' },
      { id: 'qr-3', alias: '/ongkir', title: 'Info Pengiriman', text: 'Pengiriman dari Jakarta Selatan setiap Senin-Sabtu pukul 15.00 WIB via JNE, J&T, SiCepat, dan GoSend/GrabExpress Instant.' },
      { id: 'qr-4', alias: '/rekening', title: 'Rekening Resmi', text: 'Pembayaran resmi atas nama PT Sidiq Kopi Nusantara: BCA 8810-4455-22 atau QRIS resmi di link invoice. Mohon kirim bukti transfer setelah pembayaran ya Kak.' },
      { id: 'qr-5', alias: '/komplain', title: 'Penanganan Komplain', text: 'Mohon maaf atas ketidaknyamanannya Kak. Boleh kirimkan nomor pesanan serta foto/video unboxing agar tim kami segera kirim penggantian gratis?' },
      { id: 'qr-6', alias: '/closing', title: 'Penutup Hangat', text: 'Terima kasih banyak sudah mempercayakan kebutuhan kopi Anda kepada Sidiq Roastery. Jika ada kebutuhan lain, silakan hubungi kami kapan saja!' },
    ],
    waTemplates: [
      {
        id: 'watpl-1',
        name: 'promo_hampers_akhir_tahun',
        category: 'MARKETING',
        language: 'id',
        status: 'APPROVED',
        header: 'Promo Spesial Hampers Sidiq',
        body: 'Halo {{1}}, dapatkan potongan 15% untuk pemesanan Hampers Kopi Sidiq Signature khusus minggu ini. Gratis kartu ucapan custom perusahaan!',
        footer: 'Balas STOP untuk berhenti menerima promo',
        insights: { sent: 1240, delivered: 1198, read: 982, clicked: 314 },
        createdAt: isoHoursAgo(240),
      },
      {
        id: 'watpl-2',
        name: 'pengingat_pembayaran_invoice',
        category: 'UTILITY',
        language: 'id',
        status: 'APPROVED',
        header: 'Konfirmasi Pesanan #{{1}}',
        body: 'Halo {{2}}, pesanan Anda senilai Rp{{3}} menunggu pembayaran. Silakan selesaikan sebelum pukul 15.00 WIB agar dikirim hari ini.',
        footer: 'Sidiq Roastery Billing',
        insights: { sent: 485, delivered: 479, read: 441, clicked: 208 },
        createdAt: isoHoursAgo(180),
      },
      {
        id: 'watpl-3',
        name: 'katalog_reseller_q1',
        category: 'MARKETING',
        language: 'id',
        status: 'PENDING',
        header: 'Daftar Harga Reseller Terbaru',
        body: 'Halo Mitra {{1}}, daftar harga fresh roast kuartal terbaru sudah tersedia dengan margin khusus hingga 30%.',
        footer: 'Tim Kemitraan Sidiq',
        insights: { sent: 0, delivered: 0, read: 0, clicked: 0 },
        createdAt: isoHoursAgo(20),
      },
      {
        id: 'watpl-4',
        name: 'flash_sale_lama',
        category: 'MARKETING',
        language: 'id',
        status: 'REJECTED',
        header: 'DISKON BESAR!!!',
        body: 'Klik link ini sekarang juga sebelum kehabisan stok!',
        footer: 'Promo terbatas',
        insights: { sent: 0, delivered: 0, read: 0, clicked: 0 },
        createdAt: isoHoursAgo(360),
      },
    ],
    interactiveMessages: [
      {
        id: 'int-1',
        name: 'Menu Layanan Cepat Hampers',
        kind: 'button',
        title: 'Layanan Cepat Hampers',
        body: 'Halo! Pilih layanan yang Anda butuhkan agar tim Sidiq Roastery langsung membantu:',
        footer: 'Urus Chat · Sidiq Roastery',
        buttons: [
          { id: 'b1', label: 'Cek Stok Hampers' },
          { id: 'b2', label: 'Minta Invoice' },
          { id: 'b3', label: 'Hubungi Sales' },
        ],
      },
      {
        id: 'int-2',
        name: 'Konfirmasi Jadwal Kirim',
        kind: 'button',
        title: 'Pilih Pengiriman',
        body: 'Pesanan Anda sudah siap dikemas. Pilih metode pengiriman yang paling nyaman:',
        footer: 'Pengiriman dari Jakarta Selatan',
        buttons: [
          { id: 'b4', label: 'Instant Hari Ini' },
          { id: 'b5', label: 'Reguler JNE/SiCepat' },
        ],
      },
      {
        id: 'int-3',
        name: 'Daftar Paket Office Coffee',
        kind: 'list',
        title: 'Paket Office Coffee Sidiq',
        body: 'Solusi kopi fresh roast & mesin otomatis untuk kenyamanan tim kantor Anda.',
        footer: 'Bebas biaya instalasi area Jabodetabek',
        buttonText: 'Lihat Paket',
        sections: [
          {
            title: 'Langganan Bulanan',
            rows: [
              { id: 'r1', title: 'Starter Office (20-40 org)', description: 'Rp2.450.000/bln · 6kg biji kopi + mesin' },
              { id: 'r2', title: 'Growth Office (40-80 org)', description: 'Rp4.200.000/bln · 12kg biji kopi + maintenance' },
            ],
          },
          {
            title: 'Uji Coba',
            rows: [
              { id: 'r3', title: 'Free Tasting di Kantor', description: 'Jadwalkan barista kami demo langsung di kantor Anda' },
            ],
          },
        ],
      },
      {
        id: 'int-4',
        name: 'Katalog Varian Single Origin',
        kind: 'list',
        title: 'Single Origin Fresh Roast',
        body: 'Pilih varian kopi Nusantara favorit Anda (tersedia biji utuh atau giling):',
        footer: 'Roast date maksimal 3 hari sebelum kirim',
        buttonText: 'Pilih Varian',
        sections: [
          {
            title: 'Sumatera & Sulawesi',
            rows: [
              { id: 'r4', title: 'Arabika Gayo Wash 250g', description: 'Rp95.000 · Notes: Cokelat, Jeruk Manis' },
              { id: 'r5', title: 'Toraja Sapan 250g', description: 'Rp98.000 · Notes: Karamel, Rempah Lembut' },
            ],
          },
        ],
      },
    ],
    channelCredentials: {
      whatsappCloud: {
        enabled: true,
        phoneNumberId: '10884422901',
        wabaId: '22904411820',
        accessToken: '',
        verifyToken: '',
        appSecret: '',
        displayNumber: '+62 811-9000-3344',
        hasSecret: false,
      },
      instagramDm: {
        enabled: true,
        accountId: '178414098221',
        username: '@sidiqroastery.id',
        accessToken: '',
        verifyToken: '',
        hasSecret: false,
      },
      facebookMessenger: {
        enabled: true,
        pageId: '99811220034',
        pageName: 'Sidiq Roastery Official',
        pageAccessToken: '',
        verifyToken: '',
        hasSecret: false,
      },
      webchat: {
        enabled: true,
        widgetTitle: 'Urus Chat Live Support',
        allowedOrigins: 'https://uruschat.id',
        webhookSecret: '',
        apiKey: '',
        hasSecret: false,
      },
      linkchat: {
        enabled: false,
        slug: 'urus-chat-cs',
        greeting: 'Halo! Silakan chat langsung bersama tim kami.',
        apiKey: '',
        hasSecret: false,
      },
      telegram: {
        enabled: true,
        botUsername: '@uruschat_official_bot',
        accessToken: '',
        hasSecret: false,
      },
      gmail: {
        enabled: false,
        email: 'support@uruschat.id',
        appSecret: '',
        hasSecret: false,
      },
    },
    aiSettings: {
      enabled: true,
      primaryModel: 'gemini-3.5-flash-lite',
      fallbackModel: 'gemini-3.5-flash',
      businessName: 'Sidiq Roastery (Urus Chat)',
      persona: 'Asisten CS & Sales ramah berbahasa Indonesia yang sopan, cepat tanggap, memahami produk kopi Nusantara, hampers korporat, dan kemitraan reseller.',
      tone: 'ramah-profesional',
      autoSuggest: true,
    },
    geminiConfigured: true,
  };
}
