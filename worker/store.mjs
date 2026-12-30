import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bareJid,
  collectLidPnMappings,
  contactDisplayName,
  isLidJid,
  isOwnNumberMismatch,
  isPhoneJid,
  phoneFromJid,
  resolveMessageIdentity,
  shouldIgnoreChatJid,
  timestampToIso,
  toE164,
} from './wa-history.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STORE_PATH = path.join(__dirname, 'data', 'store.json');

export function makeId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isoHoursAgo(hoursAgo) {
  return new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
}

function defaultWeekSchedule(start = '08:00', end = '17:00', weekendEnabled = false) {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    enabled: day === 0 ? false : day === 6 ? weekendEnabled : true,
    start,
    end,
  }));
}

export function createSeedData() {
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
    historySync: {},
    lidPhoneMap: {},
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
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const text = String(csvText || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export function createStore(options = {}) {
  const dataFile = options.dataFile || DEFAULT_STORE_PATH;
  let state;

  function load() {
    try {
      if (fs.existsSync(dataFile)) {
        const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.conversations)) {
          state = parsed;
          if (!state.historySync || typeof state.historySync !== 'object') state.historySync = {};
          if (!state.lidPhoneMap || typeof state.lidPhoneMap !== 'object') state.lidPhoneMap = {};
          normalizeOutgoingStatuses();
          if (backfillContactPhones()) save();
          return state;
        }
      }
    } catch {
      // fallback to fresh seed
    }
    state = createSeedData();
    save();
    return state;
  }

  /** Pesan lama yang gagal atau menggantung tidak boleh tampil seperti terkirim. */
  function normalizeOutgoingStatuses() {
    for (const conv of state.conversations) {
      for (const msg of conv.messages || []) {
        if (msg.senderType !== 'agent' || msg.isInternal) continue;
        if (msg.status === 'pending') {
          msg.status = 'failed';
          msg.deliveredViaBaileys = false;
          msg.deliveryError = msg.deliveryError || 'unconfirmed';
        } else if (msg.status === 'sent' && msg.deliveredViaBaileys === false) {
          msg.status = 'failed';
        }
      }
    }
  }

  function save() {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(state, null, 2), 'utf8');
  }

  load();

  function getState() {
    return state;
  }

  function listConversations(filters = {}) {
    const q = String(filters.q || '').trim().toLowerCase();
    const tab = String(filters.tab || 'all');
    const channelId = String(filters.channelId || '');
    const labelId = String(filters.labelId || '');
    const agentId = String(filters.agentId || '');
    const sessionId = String(filters.sessionId || '');

    return state.conversations
      .filter((conv) => {
        const contact = state.contacts.find((c) => c.id === conv.contactId);
        if (sessionId && conv.waSessionId && conv.waSessionId !== sessionId) return false;
        if (tab === 'waiting' && !conv.waitingRoom) return false;
        if (tab === 'assigned' && !conv.assignedAgentId) return false;
        if (tab === 'unread' && !(conv.unreadCount > 0)) return false;
        if (tab === 'resolved' && conv.status !== 'resolved') return false;
        if (channelId && conv.channelId !== channelId && conv.channelType !== channelId) return false;
        if (labelId && !(conv.labelIds || []).includes(labelId)) return false;
        if (agentId && conv.assignedAgentId !== agentId) return false;
        if (q) {
          const hay = [
            contact?.name || '',
            contact?.phone || '',
            contact?.email || '',
            ...(conv.messages || []).map((m) => m.text || ''),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((conv) => ({
        ...conv,
        messages: [...(conv.messages || [])].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        ),
      }))
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  }

  function updateConversation(id, patch = {}) {
    const conv = state.conversations.find((c) => c.id === id);
    if (!conv) return null;
    if (Object.prototype.hasOwnProperty.call(patch, 'assignedAgentId')) {
      conv.assignedAgentId = patch.assignedAgentId || null;
      conv.waitingRoom = !conv.assignedAgentId && conv.status !== 'resolved';
    }
    if (patch.status && ['open', 'pending', 'resolved'].includes(patch.status)) {
      conv.status = patch.status;
      if (conv.status === 'resolved') {
        conv.waitingRoom = false;
      }
    }
    if (Array.isArray(patch.labelIds)) {
      conv.labelIds = [...new Set(patch.labelIds)];
      const contact = state.contacts.find((c) => c.id === conv.contactId);
      if (contact) contact.labelIds = [...conv.labelIds];
    }
    if (patch.markRead) {
      conv.unreadCount = 0;
    }
    save();
    return conv;
  }

  function addMessage(conversationId, payload = {}) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return null;
    const isInternal = Boolean(payload.isInternal);
    const senderType = payload.senderType === 'customer' ? 'customer' : 'agent';
    const agent = state.agents.find((a) => a.id === payload.agentId) || state.agents[0];
    const contact = state.contacts.find((c) => c.id === conv.contactId);

    const msg = {
      id: makeId('msg'),
      senderType,
      senderName:
        payload.senderName ||
        (senderType === 'customer' ? contact?.name || 'Pelanggan' : agent?.name || 'Agen'),
      type: payload.type || (payload.interactive ? 'interactive' : payload.media ? 'media' : 'text'),
      text: String(payload.text || '').trim(),
      media: payload.media || undefined,
      interactive: payload.interactive || undefined,
      templateName: payload.templateName || undefined,
      status: payload.status || (senderType === 'customer' ? 'delivered' : 'sent'),
      isInternal,
      ...(payload.clientMessageId ? { clientMessageId: String(payload.clientMessageId).slice(0, 80) } : {}),
      createdAt: payload.createdAt || new Date().toISOString(),
      ...(payload.waMessageId ? { waMessageId: String(payload.waMessageId) } : {}),
      ...(payload.deliveredViaBaileys !== undefined
        ? { deliveredViaBaileys: Boolean(payload.deliveredViaBaileys) }
        : {}),
    };

    conv.messages.push(msg);
    conv.messages.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const incomingTs = new Date(msg.createdAt).getTime();
    const previousLastTs = new Date(conv.lastMessageAt || 0).getTime();
    const isLatestOrNewer = !conv.lastMessageAt || incomingTs >= previousLastTs;
    if (!isInternal && isLatestOrNewer) {
      conv.lastMessageAt = msg.createdAt;
      if (senderType === 'customer') {
        if (!payload.fromHistory) {
          conv.unreadCount = (conv.unreadCount || 0) + 1;
        }
        if (conv.status === 'resolved') conv.status = 'open';
        if (!conv.assignedAgentId) conv.waitingRoom = true;
      } else {
        conv.unreadCount = 0;
        conv.waitingRoom = false;
      }
    }
    if (!isInternal && contact) {
      const contactTs = new Date(contact.lastActiveAt || 0).getTime();
      if (!contact.lastActiveAt || incomingTs >= contactTs) {
        contact.lastActiveAt = msg.createdAt;
      }
    }
    if (!payload.skipSave) save();
    return { conversation: conv, message: msg };
  }

  function digitsOnly(phone) {
    return String(phone || '').replace(/\D/g, '');
  }

  function normalizePhoneDigits(phone) {
    const digits = digitsOnly(phone);
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    return digits;
  }

  function phonesMatch(a, b) {
    const na = normalizePhoneDigits(a);
    const nb = normalizePhoneDigits(b);
    return Boolean(na && nb && na === nb);
  }

  function findContactByPhone(phone) {
    return state.contacts.find((c) => phonesMatch(c.phone, phone)) || null;
  }

  function findContactByLid(lid) {
    const key = String(lid || '');
    if (!key) return null;
    return state.contacts.find((c) => c.lid === key || c.waJid === key) || null;
  }

  function ownIdentity() {
    const pns = new Set([...(state.waSessions || []).map((s) => s.phone), ...(state.ownWa?.pns || [])].map(toE164).filter(Boolean));
    return { pns, lids: new Set(state.ownWa?.lids || []) };
  }

  function setOwnIdentity({ pn, lid } = {}) {
    const phone = toE164(bareJid(pn));
    const ownLid = isLidJid(lid) ? bareJid(lid) : '';
    const prev = state.ownWa || { pns: [], lids: [] };
    const pns = phone && !prev.pns.includes(phone) ? [...prev.pns, phone] : prev.pns;
    const lids = ownLid && !prev.lids.includes(ownLid) ? [...prev.lids, ownLid] : prev.lids;
    if (pns === prev.pns && lids === prev.lids) return;
    state.ownWa = { pns, lids };
    save();
  }

  function rememberLidPhone(lid, phone) {
    const lidKey = bareJid(lid);
    const e164 = toE164(phone);
    if (!lidKey || !e164 || isOwnNumberMismatch(e164, lidKey, ownIdentity())) return;
    if (!state.lidPhoneMap) state.lidPhoneMap = {};
    state.lidPhoneMap[lidKey] = e164;
  }

  function contactLid(contact) {
    const conv = state.conversations.find((c) => c.contactId === contact.id && isLidJid(c.remoteJid));
    return bareJid([contact.lid, contact.phone, contact.waJid, conv?.remoteJid].find(isLidJid) || '');
  }

  /**
   * Lengkapi nomor kontak WhatsApp dari data yang sudah tersimpan. Idempoten; tidak pernah
   * menghapus atau menggabungkan kontak/percakapan. LID mentah dan nomor tidak valid dikosongkan.
   */
  function backfillContactPhones() {
    const own = ownIdentity();
    let changed = 0;
    for (const contact of state.contacts || []) {
      if (contact.channelType && contact.channelType !== 'whatsapp') continue;
      const before = JSON.stringify([contact.phone, contact.lid, contact.waJid, contact.name]);
      const oldPhone = String(contact.phone || '');
      const lid = contactLid(contact);
      if (lid && !contact.lid) contact.lid = lid;
      // Versi lama pernah menyimpan "+62..." (bukan JID) di waJid.
      if (contact.waJid && !String(contact.waJid).includes('@')) {
        const fixed = toE164(contact.waJid);
        contact.waJid = fixed ? `${fixed.slice(1)}@s.whatsapp.net` : '';
      }
      let phone = toE164(oldPhone);
      if (!phone) {
        const convs = state.conversations.filter((c) => c.contactId === contact.id);
        phone =
          [state.lidPhoneMap?.[lid], contact.waJid, ...convs.map((c) => (isPhoneJid(c.remoteJid) ? c.remoteJid : ''))]
            .map(toE164)
            .find((p) => p && !isOwnNumberMismatch(p, lid, own)) || '';
      }
      const fromWhatsApp = Boolean(lid || contact.waJid || oldPhone.includes('@'));
      // Isian manual yang tidak dikenali dibiarkan apa adanya.
      if (phone) contact.phone = phone;
      else if (fromWhatsApp) contact.phone = '';
      if (phone && lid) rememberLidPhone(lid, phone);
      const name = String(contact.name || '');
      if (name.endsWith('@lid') || (fromWhatsApp && /^\+?\d{1,7}$/.test(name))) {
        contact.name = String(contact.waJid).startsWith('0@') ? 'WhatsApp' : phone || 'Pelanggan WA';
        for (const conv of state.conversations) {
          if (conv.contactId !== contact.id) continue;
          for (const msg of conv.messages || []) {
            if (msg.senderType === 'customer' && msg.senderName === name) msg.senderName = contact.name;
          }
        }
      }
      if (JSON.stringify([contact.phone, contact.lid, contact.waJid, contact.name]) !== before) changed += 1;
    }
    return changed;
  }

  /** LID milik kontak yang nomornya belum diketahui, untuk ditanyakan ke pemetaan Baileys. */
  function listUnresolvedLids() {
    return [
      ...new Set(
        state.contacts
          .filter((c) => !toE164(c.phone))
          .map(contactLid)
          .filter(Boolean)
      ),
    ];
  }

  /** Isi nomor hasil pemetaan WhatsApp ke kontak yang sudah ada; tidak membuat/menggabung kontak. */
  function resolveContactPhone(lid, jid) {
    const lidKey = bareJid(lid);
    const phone = toE164(bareJid(jid));
    if (!isLidJid(lidKey) || !phone || isOwnNumberMismatch(phone, lidKey, ownIdentity())) return 0;
    rememberLidPhone(lidKey, phone);
    let updated = 0;
    for (const contact of state.contacts) {
      if (toE164(contact.phone) || contactLid(contact) !== lidKey) continue;
      contact.phone = phone;
      contact.lid = lidKey;
      contact.waJid = `${phone.slice(1)}@s.whatsapp.net`;
      if (contact.name === 'Pelanggan WA') contact.name = phone;
      updated += 1;
    }
    if (updated) save();
    return updated;
  }

  function mergeContacts(primary, secondary) {
    if (!primary || !secondary || primary.id === secondary.id) return primary;
    if (!toE164(primary.phone) && toE164(secondary.phone)) primary.phone = secondary.phone;
    if (!primary.lid && secondary.lid) primary.lid = secondary.lid;
    if (!primary.waJid && secondary.waJid) primary.waJid = secondary.waJid;
    if ((!primary.name || primary.name === primary.phone || primary.name === 'Pelanggan WA') && secondary.name) {
      primary.name = secondary.name;
    }
    for (const conv of state.conversations) {
      if (conv.contactId === secondary.id) conv.contactId = primary.id;
    }
    const idx = state.contacts.findIndex((c) => c.id === secondary.id);
    if (idx !== -1) state.contacts.splice(idx, 1);
    return primary;
  }

  function jidsReferToSameChat(a, b, contactId) {
    const left = String(a || '');
    const right = String(b || '');
    if (!left || !right || left === right) return true;
    const contact = contactId ? state.contacts.find((c) => c.id === contactId) : null;
    if (contact) {
      const ids = [contact.lid, contact.waJid, contact.phone ? `${normalizePhoneDigits(contact.phone)}@s.whatsapp.net` : ''].filter(Boolean);
      if (ids.includes(left) && ids.includes(right)) return true;
    }
    const map = state.lidPhoneMap || {};
    const phoneOf = (jid) => {
      if (isPhoneJid(jid)) return phoneFromJid(jid);
      return map[jid] || '';
    };
    const phoneA = phoneOf(left);
    const phoneB = phoneOf(right);
    return Boolean(phoneA && phoneB && phonesMatch(phoneA, phoneB));
  }

  function findMessageByWaId(waMessageId, scope = {}) {
    const id = String(waMessageId || '');
    if (!id) return null;
    for (const conv of state.conversations) {
      if (scope.sessionId && conv.waSessionId && conv.waSessionId !== scope.sessionId) continue;
      if (scope.remoteJid && conv.remoteJid && conv.remoteJid !== scope.remoteJid && !jidsReferToSameChat(conv.remoteJid, scope.remoteJid, conv.contactId)) {
        continue;
      }
      const message = (conv.messages || []).find((m) => m.waMessageId === id);
      if (message) return { conversation: conv, message };
    }
    return null;
  }

  function findWhatsAppConversation(contactId, sessionId) {
    return (
      state.conversations.find((c) => {
        if (c.contactId !== contactId) return false;
        if (!(c.channelType === 'whatsapp' || c.channelId === 'ch-wa-1')) return false;
        if (sessionId && c.waSessionId && c.waSessionId !== sessionId) return false;
        return true;
      }) || null
    );
  }

  function markMessageDelivery(conversationId, messageId, delivery = {}) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return null;
    const msg = (conv.messages || []).find((m) => m.id === messageId);
    if (!msg) return null;
    if (delivery.waMessageId) msg.waMessageId = String(delivery.waMessageId);
    if (delivery.deliveredViaBaileys) {
      setOutgoingStatus(msg, 'sent');
    } else if (!delivery.pending) {
      setOutgoingStatus(msg, 'failed', delivery.reason || 'send-failed');
    }
    save();
    return { conversation: conv, message: msg };
  }

  const STATUS_RANK = { pending: 0, failed: 1, sent: 2, delivered: 3, read: 4 };

  function setOutgoingStatus(msg, status, reason) {
    const current = msg.status;
    if (status === 'failed') {
      // Bukti sampai/dibaca tidak boleh ditimpa oleh error yang terlambat.
      if (current === 'delivered' || current === 'read') return false;
      msg.status = 'failed';
      msg.deliveredViaBaileys = false;
      msg.deliveryError = String(reason || 'send-failed');
      return true;
    }
    if ((STATUS_RANK[status] ?? -1) < (STATUS_RANK[current] ?? -1)) return false;
    msg.status = status;
    msg.deliveredViaBaileys = true;
    delete msg.deliveryError;
    return true;
  }

  /** Tandai pesan sedang dikirim. Mengembalikan null bila sudah dikirim/terkirim. */
  function beginDelivery(conversationId, messageId, { waMessageId, waSessionId } = {}) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    const msg = (conv?.messages || []).find((m) => m.id === messageId);
    if (!msg) return null;
    msg.status = 'pending';
    msg.pendingSince = new Date().toISOString();
    delete msg.deliveredViaBaileys;
    delete msg.deliveryError;
    if (waMessageId) msg.waMessageId = String(waMessageId);
    if (waSessionId && !conv.waSessionId) conv.waSessionId = waSessionId;
    save();
    return { conversation: conv, message: msg };
  }

  function findOutgoingByWaId(waMessageId) {
    const id = String(waMessageId || '');
    if (!id) return null;
    for (const conv of state.conversations) {
      const message = (conv.messages || []).find((m) => m.waMessageId === id && m.senderType === 'agent');
      if (message) return { conversation: conv, message };
    }
    return null;
  }

  /** Konfirmasi nyata dari WhatsApp: ack server, receipt sampai/dibaca, atau penolakan. */
  function applyMessageStatus({ waMessageId, status, errorCode } = {}) {
    if (!(status in STATUS_RANK) || status === 'pending') return null;
    const found = findOutgoingByWaId(waMessageId);
    if (!found) return null;
    const before = found.message.status;
    const reason = errorCode ? `rejected-${errorCode}` : 'rejected';
    if (setOutgoingStatus(found.message, status, reason) && before !== found.message.status) save();
    return found;
  }

  function expirePendingMessages(maxAgeMs = 90000, now = Date.now()) {
    let expired = 0;
    for (const conv of state.conversations) {
      for (const msg of conv.messages || []) {
        if (msg.senderType !== 'agent' || msg.status !== 'pending') continue;
        const since = Date.parse(msg.pendingSince || msg.createdAt || '') || 0;
        if (now - since < maxAgeMs) continue;
        setOutgoingStatus(msg, 'failed', 'unconfirmed');
        expired += 1;
      }
    }
    if (expired) save();
    return expired;
  }

  function findMessageByClientId(conversationId, clientMessageId) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    const key = String(clientMessageId || '').slice(0, 80);
    const message = key ? (conv?.messages || []).find((m) => m.clientMessageId === key) : null;
    return message ? { conversation: conv, message } : null;
  }

  function upsertWaContact(payload = {}, options = {}) {
    const own = ownIdentity();
    const identity = resolveMessageIdentity(
      {
        key: {
          remoteJid: payload.remoteJid || payload.lid || payload.waJid || '',
          senderLid: payload.lid || '',
        },
      },
      state.lidPhoneMap || {},
      own
    );
    const lid = bareJid(payload.lid || identity.lid || '');
    let phone = toE164(payload.phone) || toE164(payload.jid) || identity.phone;
    if (isOwnNumberMismatch(phone, lid, own)) phone = identity.phone;
    const rawJid = bareJid([payload.waJid, payload.jid].find(isPhoneJid) || identity.waJid || '');
    const waJid = isOwnNumberMismatch(toE164(rawJid), lid, own) ? '' : rawJid;
    if (lid && phone) rememberLidPhone(lid, phone);

    let contact =
      (phone && findContactByPhone(phone)) ||
      (lid && findContactByLid(lid)) ||
      (waJid && state.contacts.find((c) => c.waJid === waJid)) ||
      null;
    const lidContact = lid ? findContactByLid(lid) : null;
    const phoneContact = phone ? findContactByPhone(phone) : null;
    if (lidContact && phoneContact && lidContact.id !== phoneContact.id) {
      contact = mergeContacts(phoneContact, lidContact);
    }

    const channel =
      state.channels.find((c) => c.type === 'whatsapp') ||
      state.channels[0] || { id: 'ch-wa-1', type: 'whatsapp' };
    const name = contactDisplayName(
      { name: payload.name || payload.pushName || payload.notify },
      phone || 'Pelanggan WA'
    );

    if (!contact) {
      if (!phone && !lid && !waJid && !payload.remoteJid) return null;
      contact = createContact({
        name,
        phone,
        channelId: channel.id,
        channelType: 'whatsapp',
      });
    } else if (name && (!contact.name || contact.name === contact.phone || contact.name === 'Pelanggan WA')) {
      contact.name = name;
    }
    if (phone && !toE164(contact.phone)) contact.phone = phone;
    else if (isLidJid(contact.phone)) contact.phone = '';
    if (lid) contact.lid = lid;
    if (waJid) contact.waJid = waJid;
    if (!options.skipSave) save();
    return contact;
  }

  function receiveIncomingWaMessage(payload = {}) {
    const waMessageId = String(payload.waMessageId || '').trim();
    const remoteJid = String(payload.remoteJid || '');
    if (shouldIgnoreChatJid(remoteJid) && remoteJid) return null;
    if (waMessageId) {
      // Gema pesan keluar kita sendiri bisa memakai alamat LID/PN yang berbeda.
      const existing =
        (payload.fromMe ? findOutgoingByWaId(waMessageId) : null) ||
        findMessageByWaId(waMessageId, {
          sessionId: payload.sessionId,
          remoteJid,
        });
      if (existing) {
        return { ...existing, duplicate: true };
      }
    }

    const fromHistory = Boolean(payload.fromHistory);

    const contact = upsertWaContact(
      {
        phone: payload.phone,
        lid: payload.lid,
        waJid: payload.waJid,
        remoteJid,
        pushName: payload.pushName,
        name: payload.pushName,
      },
      { skipSave: true }
    );
    if (!contact) return null;

    const channel =
      state.channels.find((c) => c.type === 'whatsapp') ||
      state.channels[0] || { id: 'ch-wa-1', type: 'whatsapp' };

    let conv = findWhatsAppConversation(contact.id, payload.sessionId);
    if (!conv) {
      const stamp = payload.timestamp || new Date().toISOString();
      conv = {
        id: makeId('conv'),
        contactId: contact.id,
        channelId: channel.id,
        channelType: 'whatsapp',
        status: 'open',
        assignedAgentId: null,
        waitingRoom: !payload.fromMe,
        unreadCount: 0,
        labelIds: [...(contact.labelIds || [])],
        lastMessageAt: stamp,
        messages: [],
        waSessionId: payload.sessionId || null,
        remoteJid: remoteJid || contact.waJid || contact.lid || '',
      };
      state.conversations.unshift(conv);
    } else {
      if (payload.sessionId && !conv.waSessionId) conv.waSessionId = payload.sessionId;
      const phoneJid = payload.waJid || (payload.phone ? `${normalizePhoneDigits(payload.phone)}@s.whatsapp.net` : '');
      if (phoneJid) conv.remoteJid = phoneJid;
      else if (remoteJid && !conv.remoteJid) conv.remoteJid = remoteJid;
    }

    const fromMe = Boolean(payload.fromMe);
    const result = addMessage(conv.id, {
      senderType: fromMe ? 'agent' : 'customer',
      senderName: fromMe ? payload.senderName || 'WhatsApp HP' : contact.name,
      text: payload.text,
      type: payload.type || 'text',
      waMessageId: waMessageId || undefined,
      status: fromMe && ['delivered', 'read'].includes(payload.status) ? payload.status : undefined,
      createdAt: payload.timestamp,
      fromHistory,
      skipSave: true,
    });
    if (result && payload.unreadCount != null && fromHistory) {
      const latestTs = new Date(result.conversation.lastMessageAt || 0).getTime();
      const msgTs = new Date(payload.timestamp || 0).getTime();
      if (!Number.isFinite(msgTs) || msgTs >= latestTs) {
        result.conversation.unreadCount = Math.max(0, Number(payload.unreadCount) || 0);
      }
    }
    if (!payload.skipSave) save();
    if (result) {
      const liveIncoming = !fromHistory && !fromMe && payload.source !== 'append';
      const triggered = liveIncoming ? evaluateIncomingAutomations(result.conversation, payload.text) : [];
      if (!payload.skipSave) save();
      return { ...result, triggeredAutomations: triggered, duplicate: false };
    }
    return result;
  }

  function ingestMessagingHistory(sessionId, payload = {}) {
    const stats = { contacts: 0, chats: 0, messages: 0, skipped: 0, mappings: 0 };
    for (const mapping of collectLidPnMappings(payload)) {
      applyPhoneNumberShare(mapping);
      stats.mappings += 1;
    }
    for (const contact of payload.contacts || []) {
      const jid = String(contact.id || contact.jid || '');
      if (shouldIgnoreChatJid(jid) && jid) {
        stats.skipped += 1;
        continue;
      }
      const saved = upsertWaContact(
        {
          remoteJid: jid,
          jid: contact.jid || (isPhoneJid(jid) ? jid : ''),
          lid: contact.lid || (isLidJid(jid) ? jid : ''),
          phone: toE164(contact.phoneNumber) || toE164(contact.jid) || toE164(jid),
          name: contact.name,
          notify: contact.notify,
          pushName: contact.notify || contact.name,
        },
        { skipSave: true }
      );
      if (saved) stats.contacts += 1;
    }

    for (const chat of payload.chats || []) {
      const jid = String(chat.id || '');
      if (shouldIgnoreChatJid(jid)) {
        stats.skipped += 1;
        continue;
      }
      const contact = upsertWaContact(
        {
          remoteJid: jid,
          lid: chat.lidJid || (isLidJid(jid) ? jid : ''),
          waJid: chat.pnJid || (isPhoneJid(jid) ? jid : ''),
          phone: chat.pnJid ? phoneFromJid(chat.pnJid) : isPhoneJid(jid) ? phoneFromJid(jid) : '',
          name: chat.name,
        },
        { skipSave: true }
      );
      if (!contact) continue;
      let conv = findWhatsAppConversation(contact.id, sessionId);
      if (!conv) {
        conv = {
          id: makeId('conv'),
          contactId: contact.id,
          channelId: (state.channels.find((c) => c.type === 'whatsapp') || {}).id || 'ch-wa-1',
          channelType: 'whatsapp',
          status: 'open',
          assignedAgentId: null,
          waitingRoom: false,
          unreadCount: Math.max(0, Number(chat.unreadCount) || 0),
          labelIds: [...(contact.labelIds || [])],
          lastMessageAt: timestampToIso(chat.conversationTimestamp || chat.lastMessageRecvTimestamp, new Date().toISOString()),
          messages: [],
          waSessionId: sessionId,
          remoteJid: jid,
        };
        state.conversations.unshift(conv);
      } else {
        conv.waSessionId = conv.waSessionId || sessionId;
        conv.remoteJid = conv.remoteJid || jid;
        if (chat.unreadCount != null) {
          const chatTs = timestampToIso(chat.conversationTimestamp || chat.lastMessageRecvTimestamp, '');
          if (!chatTs || new Date(chatTs).getTime() >= new Date(conv.lastMessageAt || 0).getTime()) {
            conv.unreadCount = Math.max(0, Number(chat.unreadCount) || 0);
          }
        }
      }
      stats.chats += 1;
    }

    const historyMessages = [...(payload.messages || [])].sort(
      (a, b) => (Number(a.messageTimestamp) || 0) - (Number(b.messageTimestamp) || 0)
    );
    for (const msg of historyMessages) {
      const remoteJid = String(msg?.key?.remoteJid || '');
      if (shouldIgnoreChatJid(remoteJid)) {
        stats.skipped += 1;
        continue;
      }
      if (msg.message?.protocolMessage || msg.message?.reactionMessage) {
        stats.skipped += 1;
        continue;
      }
      const text = payload.extractText ? payload.extractText(msg.message) : '';
      if (!text) {
        stats.skipped += 1;
        continue;
      }
      const identity = resolveMessageIdentity(msg, state.lidPhoneMap || {}, ownIdentity());
      const result = receiveIncomingWaMessage({
        sessionId,
        phone: identity.phone,
        lid: identity.lid,
        waJid: identity.waJid,
        remoteJid,
        // Pada pesan sendiri pushName adalah nama pemilik, bukan nama pelanggan.
        pushName: (!msg.key?.fromMe && msg.pushName) || identity.phone || '',
        text,
        waMessageId: msg.key?.id || '',
        timestamp: timestampToIso(msg.messageTimestamp),
        fromMe: Boolean(msg.key?.fromMe),
        status: Number(msg.status) === 3 ? 'delivered' : Number(msg.status) >= 4 ? 'read' : undefined,
        fromHistory: true,
        source: 'history',
        skipSave: true,
      });
      if (result && !result.duplicate) stats.messages += 1;
    }

    for (const conv of state.conversations) {
      conv.messages = [...(conv.messages || [])].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      const last = [...conv.messages].reverse().find((m) => !m.isInternal);
      if (last) {
        conv.lastMessageAt = last.createdAt;
        if (last.senderType === 'agent') conv.waitingRoom = false;
      }
    }

    backfillContactPhones();
    save();
    return stats;
  }

  function applyPhoneNumberShare({ lid, jid }) {
    const lidKey = bareJid(lid);
    const phone = toE164(String(jid || '').includes('@') ? bareJid(jid) : jid);
    if (!lidKey || !phone || isOwnNumberMismatch(phone, lidKey, ownIdentity())) return null;
    rememberLidPhone(lidKey, phone);
    const phoneJid = `${phone.slice(1)}@s.whatsapp.net`;
    return upsertWaContact({ lid: lidKey, jid: phoneJid, waJid: phoneJid, phone, remoteJid: phoneJid });
  }

  function getHistorySyncStatus(sessionId) {
    if (!state.historySync) state.historySync = {};
    if (sessionId) return state.historySync[sessionId] || null;
    return state.historySync;
  }

  function setHistorySyncStatus(sessionId, patch = {}) {
    if (!state.historySync) state.historySync = {};
    const prev = state.historySync[sessionId] || {
      sessionId,
      status: 'idle',
      contacts: 0,
      chats: 0,
      messages: 0,
    };
    state.historySync[sessionId] = {
      ...prev,
      ...patch,
      sessionId,
      updatedAt: new Date().toISOString(),
    };
    save();
    return state.historySync[sessionId];
  }

  function isHistoryStoreEmpty(sessionId) {
    const conversations = state.conversations.filter((c) => {
      if (!(c.channelType === 'whatsapp' || c.channelId === 'ch-wa-1')) return false;
      if (sessionId && c.waSessionId && c.waSessionId !== sessionId) return false;
      return true;
    });
    const contacts = state.contacts.filter((c) => !c.channelType || c.channelType === 'whatsapp');
    return conversations.length === 0 && contacts.length === 0;
  }

  function listHistoryChats(sessionId) {
    const chats = state.conversations
      .filter((c) => c.channelType === 'whatsapp' && (!sessionId || !c.waSessionId || c.waSessionId === sessionId))
      .map((c) => {
        const messages = [...(c.messages || [])].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        const oldest = messages.find((m) => m.waMessageId);
        const contact = state.contacts.find((item) => item.id === c.contactId);
        const phoneJid = contact?.waJid || (contact?.phone ? `${normalizePhoneDigits(contact.phone)}@s.whatsapp.net` : '');
        return {
          conversationId: c.id,
          contactId: c.contactId,
          sessionId: c.waSessionId || sessionId,
          remoteJid: phoneJid || c.remoteJid || contact?.lid || '',
          oldestMessageId: oldest?.waMessageId || '',
          oldestFromMe: oldest?.senderType === 'agent',
          oldestTimestampMs: oldest ? new Date(oldest.createdAt).getTime() : Date.now(),
          messageCount: messages.length,
          kind: 'conversation',
        };
      })
      .filter((c) => c.remoteJid);

    const coveredContacts = new Set(chats.map((c) => c.contactId).filter(Boolean));
    const seenJids = new Set(chats.map((c) => c.remoteJid));
    for (const contact of state.contacts) {
      if (contact.channelType && contact.channelType !== 'whatsapp') continue;
      if (coveredContacts.has(contact.id)) continue;
      const digits = normalizePhoneDigits(contact.phone);
      const remoteJid = contact.waJid || (digits ? `${digits}@s.whatsapp.net` : '') || contact.lid || '';
      if (!remoteJid || seenJids.has(remoteJid) || shouldIgnoreChatJid(remoteJid)) continue;
      seenJids.add(remoteJid);
      chats.push({
        conversationId: null,
        contactId: contact.id,
        sessionId: sessionId || null,
        remoteJid,
        oldestMessageId: '',
        oldestFromMe: false,
        oldestTimestampMs: Date.now(),
        messageCount: 0,
        kind: 'contact',
      });
    }
    return chats;
  }

  function evaluateIncomingAutomations(conv, incomingText) {
    const triggered = [];
    const lower = String(incomingText || '').toLowerCase();

    for (const bot of state.chatbots) {
      if (!bot.isActive) continue;
      if (bot.channelIds?.length && !bot.channelIds.includes(conv.channelId)) continue;
      const matched = (bot.triggers || []).some((trg) => {
        if (!['chat-in', 'last-message-customer', 'last-message', 'interactive-message'].includes(trg.type)) {
          return false;
        }
        const kws = (trg.keywords || []).map((k) => String(k).toLowerCase()).filter(Boolean);
        if (!kws.length) return true;
        return trg.matchMode === 'exact'
          ? kws.some((kw) => lower === kw)
          : kws.some((kw) => lower.includes(kw));
      });
      if (!matched) continue;

      for (const act of bot.actions || []) {
        if (act.type === 'add-label' && act.value && !conv.labelIds.includes(act.value)) {
          conv.labelIds.push(act.value);
          const contact = state.contacts.find((c) => c.id === conv.contactId);
          if (contact && !contact.labelIds.includes(act.value)) contact.labelIds.push(act.value);
        } else if (act.type === 'assign-agent' && act.value) {
          conv.assignedAgentId = act.value;
          conv.waitingRoom = false;
        } else if (act.type === 'send-text' && act.value) {
          const autoMsg = {
            id: makeId('msg'),
            senderType: 'agent',
            senderName: `Chatbot · ${bot.name}`,
            type: 'text',
            text: act.value,
            status: 'sent',
            isInternal: false,
            createdAt: new Date().toISOString(),
          };
          conv.messages.push(autoMsg);
          triggered.push({ kind: 'chatbot', botName: bot.name, message: autoMsg });
        } else if (act.type === 'send-interactive' && act.value) {
          const tpl = state.interactiveMessages.find((im) => im.id === act.value);
          if (tpl) {
            const autoMsg = {
              id: makeId('msg'),
              senderType: 'agent',
              senderName: `Chatbot · ${bot.name}`,
              type: 'interactive',
              text: tpl.body,
              interactive: tpl,
              status: 'sent',
              isInternal: false,
              createdAt: new Date().toISOString(),
            };
            conv.messages.push(autoMsg);
            triggered.push({ kind: 'chatbot', botName: bot.name, message: autoMsg });
          }
        }
      }
      break;
    }

    if (triggered.length === 0 && state.autoResponse?.online?.enabled) {
      const autoMsg = {
        id: makeId('msg'),
        senderType: 'agent',
        senderName: 'Balasan Otomatis',
        type: 'text',
        text: state.autoResponse.online.message,
        status: 'sent',
        isInternal: false,
        createdAt: new Date().toISOString(),
      };
      conv.messages.push(autoMsg);
      triggered.push({ kind: 'auto-response', message: autoMsg });
    }

    if (triggered.length > 0) {
      conv.lastMessageAt = new Date().toISOString();
      save();
    }
    return triggered;
  }

  function listContacts(filters = {}) {
    const q = String(filters.q || '').trim().toLowerCase();
    const channelId = String(filters.channelId || '');
    const labelId = String(filters.labelId || '');
    return state.contacts.filter((c) => {
      if (channelId && c.channelId !== channelId && c.channelType !== channelId) return false;
      if (labelId && !(c.labelIds || []).includes(labelId)) return false;
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.email || ''} ${c.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function createContact(payload = {}) {
    const channel = state.channels.find((c) => c.id === payload.channelId) || state.channels[0];
    const now = new Date().toISOString();
    const contact = {
      id: makeId('cnt'),
      name: String(payload.name || 'Kontak Baru').trim(),
      phone: String(payload.phone || '').trim(),
      email: String(payload.email || '').trim(),
      channelId: channel.id,
      channelType: payload.channelType || channel.type,
      labelIds: Array.isArray(payload.labelIds) ? [...new Set(payload.labelIds)] : [],
      notes: String(payload.notes || '').trim(),
      alamat: String(payload.alamat || '').trim(),
      tanggalLahir: String(payload.tanggalLahir || '').trim(),
      perusahaan: String(payload.perusahaan || '').trim(),
      jabatan: String(payload.jabatan || '').trim(),
      lastActiveAt: now,
      createdAt: now,
    };
    state.contacts.unshift(contact);
    save();
    return contact;
  }

  function updateContact(id, patch = {}) {
    const contact = state.contacts.find((c) => c.id === id);
    if (!contact) return null;
    if (patch.name !== undefined) contact.name = String(patch.name).trim();
    if (patch.phone !== undefined) contact.phone = String(patch.phone).trim();
    if (patch.email !== undefined) contact.email = String(patch.email).trim();
    if (patch.notes !== undefined) contact.notes = String(patch.notes).trim();
    if (patch.alamat !== undefined) contact.alamat = String(patch.alamat).trim();
    if (patch.tanggalLahir !== undefined) contact.tanggalLahir = String(patch.tanggalLahir).trim();
    if (patch.perusahaan !== undefined) contact.perusahaan = String(patch.perusahaan).trim();
    if (patch.jabatan !== undefined) contact.jabatan = String(patch.jabatan).trim();
    if (patch.channelId) {
      const ch = state.channels.find((c) => c.id === patch.channelId);
      if (ch) {
        contact.channelId = ch.id;
        contact.channelType = ch.type;
      }
    }
    if (Array.isArray(patch.labelIds)) {
      contact.labelIds = [...new Set(patch.labelIds)];
      for (const conv of state.conversations) {
        if (conv.contactId === contact.id) {
          conv.labelIds = [...contact.labelIds];
        }
      }
    }
    save();
    return contact;
  }

  function deleteContact(id) {
    const idx = state.contacts.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    state.contacts.splice(idx, 1);
    save();
    return true;
  }

  function exportContactsCsv() {
    const header = [
      'Nama',
      'Telepon',
      'Email',
      'Saluran',
      'Label',
      'Catatan',
      'Alamat',
      'Tanggal Lahir',
      'Perusahaan',
      'Jabatan',
    ];
    const lines = [header.join(',')];
    for (const c of state.contacts) {
      const labelNames = (c.labelIds || [])
        .map((lid) => state.labels.find((l) => l.id === lid)?.name || lid)
        .join(';');
      lines.push(
        [
          escapeCsvCell(c.name),
          escapeCsvCell(c.phone),
          escapeCsvCell(c.email),
          escapeCsvCell(c.channelType),
          escapeCsvCell(labelNames),
          escapeCsvCell(c.notes),
          escapeCsvCell(c.alamat || ''),
          escapeCsvCell(c.tanggalLahir || ''),
          escapeCsvCell(c.perusahaan || ''),
          escapeCsvCell(c.jabatan || ''),
        ].join(',')
      );
    }
    return lines.join('\r\n');
  }

  function importContactsCsv(csvText) {
    const rows = parseCsvRows(csvText);
    if (rows.length === 0) return { imported: 0, contacts: [] };
    const firstRowLower = rows[0].map((v) => v.toLowerCase());
    const hasHeader =
      firstRowLower.includes('nama') ||
      firstRowLower.includes('name') ||
      firstRowLower.includes('telepon') ||
      firstRowLower.includes('phone');
    const dataRows = hasHeader ? rows.slice(1) : rows;
    const imported = [];
    for (const r of dataRows) {
      const name = (r[0] || '').trim();
      const phone = (r[1] || '').trim();
      if (!name && !phone) continue;
      const email = (r[2] || '').trim();
      const channelHint = (r[3] || '').trim().toLowerCase();
      const matchedCh =
        state.channels.find(
          (c) => c.type === channelHint || c.name.toLowerCase().includes(channelHint)
        ) || state.channels[0];
      const rawLabels = (r[4] || '')
        .split(/[;|]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const labelIds = [];
      for (const lblName of rawLabels) {
        const found = state.labels.find((l) => l.name.toLowerCase() === lblName.toLowerCase());
        if (found) labelIds.push(found.id);
      }
      const notes = (r[5] || '').trim();
      const alamat = (r[6] || '').trim();
      const tanggalLahir = (r[7] || '').trim();
      const perusahaan = (r[8] || '').trim();
      const jabatan = (r[9] || '').trim();
      imported.push(
        createContact({
          name: name || phone,
          phone,
          email,
          channelId: matchedCh.id,
          channelType: matchedCh.type,
          labelIds,
          notes,
          alamat,
          tanggalLahir,
          perusahaan,
          jabatan,
        })
      );
    }
    return { imported: imported.length, contacts: imported };
  }

  function createLabel(payload = {}) {
    const label = {
      id: makeId('lbl'),
      name: String(payload.name || 'Label Baru').trim(),
      color: String(payload.color || '#A66E43').trim(),
    };
    state.labels.push(label);
    save();
    return label;
  }

  function updateLabel(id, patch = {}) {
    const label = state.labels.find((l) => l.id === id);
    if (!label) return null;
    if (patch.name !== undefined) label.name = String(patch.name).trim();
    if (patch.color !== undefined) label.color = String(patch.color).trim();
    save();
    return label;
  }

  function deleteLabel(id) {
    const idx = state.labels.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    state.labels.splice(idx, 1);
    for (const c of state.contacts) {
      c.labelIds = (c.labelIds || []).filter((lid) => lid !== id);
    }
    for (const conv of state.conversations) {
      conv.labelIds = (conv.labelIds || []).filter((lid) => lid !== id);
    }
    save();
    return true;
  }

  function createPipeline(payload = {}) {
    const rawStages = Array.isArray(payload.stages) && payload.stages.length > 0
      ? payload.stages
      : ['Prospek Baru', 'Kualifikasi', 'Penawaran', 'Closing'];
    const palette = ['#8D5A34', '#A66E43', '#C69763', '#6D4C41', '#3E2723'];
    const pipeline = {
      id: makeId('pipe'),
      name: String(payload.name || 'Pipeline Baru').trim(),
      description: String(payload.description || '').trim(),
      stages: rawStages.map((s, idx) =>
        typeof s === 'string'
          ? { id: makeId('stg'), name: s.trim() || `Stage ${idx + 1}`, color: palette[idx % palette.length] }
          : { id: s.id || makeId('stg'), name: String(s.name || `Stage ${idx + 1}`).trim(), color: s.color || palette[idx % palette.length] }
      ),
    };
    state.pipelines.push(pipeline);
    save();
    return pipeline;
  }

  function createLead(payload = {}) {
    const pipeline = state.pipelines.find((p) => p.id === payload.pipelineId) || state.pipelines[0];
    const stage = pipeline.stages.find((s) => s.id === payload.stageId) || pipeline.stages[0];
    const now = new Date().toISOString();
    const lead = {
      id: makeId('lead'),
      pipelineId: pipeline.id,
      stageId: stage.id,
      contactId: payload.contactId || state.contacts[0]?.id || '',
      conversationId: payload.conversationId || null,
      title: String(payload.title || 'Prospek Baru').trim(),
      value: Math.max(0, Number(payload.value || 0)),
      status: ['open', 'won', 'lost'].includes(payload.status) ? payload.status : 'open',
      assignedAgentId: payload.assignedAgentId || state.agents[0]?.id || null,
      notes: String(payload.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    state.leads.unshift(lead);
    save();
    return lead;
  }

  function updateLead(id, patch = {}) {
    const lead = state.leads.find((l) => l.id === id);
    if (!lead) return null;
    if (patch.pipelineId) lead.pipelineId = patch.pipelineId;
    if (patch.stageId) lead.stageId = patch.stageId;
    if (patch.title !== undefined) lead.title = String(patch.title).trim();
    if (patch.value !== undefined) lead.value = Math.max(0, Number(patch.value) || 0);
    if (patch.status && ['open', 'won', 'lost'].includes(patch.status)) lead.status = patch.status;
    if (patch.assignedAgentId !== undefined) lead.assignedAgentId = patch.assignedAgentId || null;
    if (patch.notes !== undefined) lead.notes = String(patch.notes).trim();
    lead.updatedAt = new Date().toISOString();
    save();
    return lead;
  }

  function deleteLead(id) {
    const idx = state.leads.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    state.leads.splice(idx, 1);
    save();
    return true;
  }

  function computeCampaignTargets(labelIds = [], excludeLabelIds = []) {
    const inc = new Set(labelIds || []);
    const exc = new Set(excludeLabelIds || []);
    return state.contacts.filter((c) => {
      const cLabels = c.labelIds || [];
      if (exc.size > 0 && cLabels.some((l) => exc.has(l))) return false;
      if (inc.size === 0) return true;
      return cLabels.some((l) => inc.has(l));
    });
  }

  function createCampaign(payload = {}) {
    const dryRun = payload.dryRun !== undefined ? Boolean(payload.dryRun) : true;
    const labelIds = Array.isArray(payload.labelIds) ? payload.labelIds : [];
    const excludeLabelIds = Array.isArray(payload.excludeLabelIds) ? payload.excludeLabelIds : [];
    const targets = computeCampaignTargets(labelIds, excludeLabelIds);
    const mode = payload.action === 'draft' ? 'draft' : dryRun ? 'simulated' : payload.broadcastTime ? 'pending' : 'sent';

    const campaign = {
      id: makeId('cmp'),
      title: String(payload.title || 'Kampanye Siaran Baru').trim(),
      channelId: payload.channelId || state.channels[0]?.id || 'ch-wa-1',
      templateId: String(payload.templateId || ''),
      message: String(payload.message || '').trim(),
      labelIds,
      excludeLabelIds,
      broadcastTime: String(payload.broadcastTime || 'Segera (WIB)').trim(),
      delaySeconds: Math.max(1, Number(payload.delaySeconds || 8)),
      dryRun,
      status: mode,
      stats: {
        totalTarget: targets.length,
        sentCount: mode === 'simulated' || mode === 'sent' ? targets.length : 0,
        deliveredCount: mode === 'simulated' || mode === 'sent' ? targets.length : 0,
        readCount: 0,
      },
      createdAt: new Date().toISOString(),
    };
    state.campaigns.unshift(campaign);
    save();
    return { campaign, targetContacts: targets.map((t) => ({ id: t.id, name: t.name, phone: t.phone })) };
  }

  function executeCampaign(id, options = {}) {
    const cmp = state.campaigns.find((c) => c.id === id);
    if (!cmp) return null;
    const dryRun = options.dryRun !== undefined ? Boolean(options.dryRun) : Boolean(cmp.dryRun);
    const targets = computeCampaignTargets(cmp.labelIds, cmp.excludeLabelIds);
    cmp.dryRun = dryRun;
    cmp.status = dryRun ? 'simulated' : 'sent';
    cmp.stats = {
      totalTarget: targets.length,
      sentCount: targets.length,
      deliveredCount: targets.length,
      readCount: dryRun ? 0 : Math.floor(targets.length * 0.7),
    };
    save();
    return { campaign: cmp, targetContacts: targets.map((t) => ({ id: t.id, name: t.name, phone: t.phone })) };
  }

  function deleteCampaign(id) {
    const idx = state.campaigns.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    state.campaigns.splice(idx, 1);
    save();
    return true;
  }

  function updateAutoResponse(patch = {}) {
    state.autoResponse = {
      timezone: patch.timezone || state.autoResponse.timezone || 'Asia/Jakarta',
      online: {
        ...state.autoResponse.online,
        ...(patch.online || {}),
      },
      offline: {
        ...state.autoResponse.offline,
        ...(patch.offline || {}),
      },
    };
    save();
    return state.autoResponse;
  }

  function upsertChatAutomation(payload = {}, id = null) {
    if (id) {
      const existing = state.chatAutomations.find((a) => a.id === id);
      if (!existing) return null;
      Object.assign(existing, {
        name: payload.name !== undefined ? String(payload.name).trim() : existing.name,
        channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : existing.channelIds,
        triggerType: payload.triggerType || existing.triggerType,
        keywords: Array.isArray(payload.keywords) ? payload.keywords : existing.keywords,
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive,
        messages: Array.isArray(payload.messages) ? payload.messages : existing.messages,
      });
      save();
      return existing;
    }
    const item = {
      id: makeId('auto'),
      name: String(payload.name || 'Otomasi Baru').trim(),
      channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : ['ch-wa-1'],
      triggerType: payload.triggerType || 'keyword',
      keywords: Array.isArray(payload.keywords) ? payload.keywords : [],
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      messages: Array.isArray(payload.messages) ? payload.messages : [],
    };
    state.chatAutomations.unshift(item);
    save();
    return item;
  }

  function deleteChatAutomation(id) {
    const idx = state.chatAutomations.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    state.chatAutomations.splice(idx, 1);
    save();
    return true;
  }

  function upsertChatbot(payload = {}, id = null) {
    if (id) {
      const existing = state.chatbots.find((b) => b.id === id);
      if (!existing) return null;
      Object.assign(existing, {
        name: payload.name !== undefined ? String(payload.name).trim() : existing.name,
        channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : existing.channelIds,
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive,
        triggers: Array.isArray(payload.triggers) ? payload.triggers : existing.triggers,
        actions: Array.isArray(payload.actions) ? payload.actions : existing.actions,
      });
      save();
      return existing;
    }
    const bot = {
      id: makeId('bot'),
      name: String(payload.name || 'Flow Chatbot Baru').trim(),
      channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : ['ch-wa-1'],
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      triggers: Array.isArray(payload.triggers) ? payload.triggers : [],
      actions: Array.isArray(payload.actions) ? payload.actions : [],
    };
    state.chatbots.unshift(bot);
    save();
    return bot;
  }

  function deleteChatbot(id) {
    const idx = state.chatbots.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    state.chatbots.splice(idx, 1);
    save();
    return true;
  }

  function upsertQuickReply(payload = {}, id = null) {
    if (id) {
      const existing = state.quickReplies.find((q) => q.id === id);
      if (!existing) return null;
      if (payload.alias !== undefined) {
        const clean = String(payload.alias).trim();
        existing.alias = clean.startsWith('/') ? clean : `/${clean}`;
      }
      if (payload.title !== undefined) existing.title = String(payload.title).trim();
      if (payload.text !== undefined) existing.text = String(payload.text).trim();
      save();
      return existing;
    }
    const rawAlias = String(payload.alias || '/balas').trim();
    const item = {
      id: makeId('qr'),
      alias: rawAlias.startsWith('/') ? rawAlias : `/${rawAlias}`,
      title: String(payload.title || 'Balasan Cepat').trim(),
      text: String(payload.text || '').trim(),
    };
    state.quickReplies.unshift(item);
    save();
    return item;
  }

  function deleteQuickReply(id) {
    const idx = state.quickReplies.findIndex((q) => q.id === id);
    if (idx === -1) return false;
    state.quickReplies.splice(idx, 1);
    save();
    return true;
  }

  function createWaTemplate(payload = {}) {
    const item = {
      id: makeId('watpl'),
      name: String(payload.name || 'template_baru').trim().toLowerCase().replace(/\s+/g, '_'),
      category: payload.category || 'UTILITY',
      language: payload.language || 'id',
      status: ['APPROVED', 'PENDING', 'REJECTED'].includes(payload.status) ? payload.status : 'PENDING',
      header: String(payload.header || '').trim(),
      body: String(payload.body || '').trim(),
      footer: String(payload.footer || '').trim(),
      insights: { sent: 0, delivered: 0, read: 0, clicked: 0 },
      createdAt: new Date().toISOString(),
    };
    state.waTemplates.unshift(item);
    save();
    return item;
  }

  function deleteWaTemplate(id) {
    const idx = state.waTemplates.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    state.waTemplates.splice(idx, 1);
    save();
    return true;
  }

  function createInteractiveMessage(payload = {}) {
    const kind = payload.kind === 'list' ? 'list' : 'button';
    const item = {
      id: makeId('int'),
      name: String(payload.name || 'Pesan Interaktif Baru').trim(),
      kind,
      title: String(payload.title || '').trim(),
      body: String(payload.body || '').trim(),
      footer: String(payload.footer || '').trim(),
      ...(kind === 'button'
        ? {
            buttons: (Array.isArray(payload.buttons) ? payload.buttons : [])
              .slice(0, 3)
              .map((b, i) => ({ id: b.id || `b-${i + 1}`, label: String(b.label || `Tombol ${i + 1}`).trim() })),
          }
        : {
            buttonText: String(payload.buttonText || 'Pilih Menu').trim(),
            sections: Array.isArray(payload.sections) ? payload.sections : [],
          }),
    };
    state.interactiveMessages.unshift(item);
    save();
    return item;
  }

  function deleteInteractiveMessage(id) {
    const idx = state.interactiveMessages.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    state.interactiveMessages.splice(idx, 1);
    save();
    return true;
  }

  function addWaSession(payload = {}) {
    const id = String(payload.id || makeId('wa'))
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-');
    const session = {
      id,
      name: String(payload.name || 'Perangkat WA Baru').trim(),
      phone: String(payload.phone || '').trim(),
      status: 'disconnected',
      updatedAt: new Date().toISOString(),
    };
    state.waSessions.push(session);
    save();
    return session;
  }

  function updateWaSession(id, patch = {}) {
    const s = state.waSessions.find((item) => item.id === id);
    if (!s) return null;
    if (patch.name !== undefined) s.name = String(patch.name).trim();
    if (patch.phone !== undefined) s.phone = String(patch.phone).trim();
    if (patch.status !== undefined) s.status = patch.status;
    s.updatedAt = new Date().toISOString();
    save();
    return s;
  }

  function deleteWaSession(id) {
    const idx = state.waSessions.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    state.waSessions.splice(idx, 1);
    save();
    return true;
  }

  function updateAiSettings(patch = {}) {
    state.aiSettings = {
      ...state.aiSettings,
      ...(patch.enabled !== undefined ? { enabled: Boolean(patch.enabled) } : {}),
      ...(patch.primaryModel ? { primaryModel: String(patch.primaryModel).trim() } : {}),
      ...(patch.fallbackModel ? { fallbackModel: String(patch.fallbackModel).trim() } : {}),
      ...(patch.businessName !== undefined ? { businessName: String(patch.businessName).trim() } : {}),
      ...(patch.persona !== undefined ? { persona: String(patch.persona).trim() } : {}),
      ...(patch.tone ? { tone: String(patch.tone).trim() } : {}),
      ...(patch.autoSuggest !== undefined ? { autoSuggest: Boolean(patch.autoSuggest) } : {}),
    };
    save();
    return state.aiSettings;
  }

  function buildReports(filters = {}) {
    const fromMs = filters.from ? new Date(filters.from).getTime() : 0;
    const toMs = filters.to ? new Date(`${filters.to}T23:59:59.999Z`).getTime() : Number.POSITIVE_INFINITY;

    const inRange = (iso) => {
      const t = new Date(iso || 0).getTime();
      if (Number.isNaN(t)) return true;
      return t >= fromMs && t <= toMs;
    };

    const convs = state.conversations.filter((c) => inRange(c.lastMessageAt));
    const leads = state.leads.filter((l) => inRange(l.createdAt));

    let incomingMessages = 0;
    let outgoingMessages = 0;
    let totalResponseSec = 0;
    let responseCount = 0;

    for (const c of convs) {
      if (typeof c.firstResponseSeconds === 'number') {
        totalResponseSec += c.firstResponseSeconds;
        responseCount += 1;
      }
      for (const m of c.messages || []) {
        if (m.isInternal) continue;
        if (m.senderType === 'customer') incomingMessages += 1;
        else outgoingMessages += 1;
      }
    }

    const resolvedConversations = convs.filter((c) => c.status === 'resolved').length;
    const wonLeads = leads.filter((l) => l.status === 'won');
    const conversionRate = leads.length > 0 ? Math.round((wonLeads.length / leads.length) * 100) : 0;

    const channelPerformance = state.channels.map((ch) => {
      const chConvs = convs.filter((c) => c.channelId === ch.id);
      const msgs = chConvs.reduce((acc, c) => acc + (c.messages || []).filter((m) => !m.isInternal).length, 0);
      return {
        channelId: ch.id,
        channelName: ch.name,
        channelType: ch.type,
        conversations: chConvs.length,
        resolved: chConvs.filter((c) => c.status === 'resolved').length,
        messages: msgs,
      };
    });

    const agentPerformance = state.agents.map((ag) => {
      const agConvs = convs.filter((c) => c.assignedAgentId === ag.id);
      const avgSec = agConvs.length
        ? Math.round(agConvs.reduce((acc, c) => acc + (c.firstResponseSeconds || 60), 0) / agConvs.length)
        : 0;
      const agLeadsWon = leads.filter((l) => l.assignedAgentId === ag.id && l.status === 'won');
      return {
        agentId: ag.id,
        agentName: ag.name,
        role: ag.role,
        assigned: agConvs.length,
        resolved: agConvs.filter((c) => c.status === 'resolved').length,
        avgResponseSeconds: avgSec,
        wonValue: agLeadsWon.reduce((acc, l) => acc + (l.value || 0), 0),
      };
    });

    const pipelineBreakdown = state.pipelines.map((p) => {
      const pLeads = leads.filter((l) => l.pipelineId === p.id);
      return {
        pipelineId: p.id,
        pipelineName: p.name,
        total: pLeads.length,
        open: pLeads.filter((l) => l.status === 'open').length,
        won: pLeads.filter((l) => l.status === 'won').length,
        lost: pLeads.filter((l) => l.status === 'lost').length,
        totalValue: pLeads.reduce((acc, l) => acc + (l.value || 0), 0),
        wonValue: pLeads.filter((l) => l.status === 'won').reduce((acc, l) => acc + (l.value || 0), 0),
      };
    });

    return {
      kpi: {
        totalConversations: convs.length,
        incomingMessages,
        outgoingMessages,
        avgResponseSeconds: responseCount ? Math.round(totalResponseSec / responseCount) : 0,
        resolvedTickets: resolvedConversations,
        pipelineConversionRate: conversionRate,
        wonDealValue: wonLeads.reduce((acc, l) => acc + (l.value || 0), 0),
      },
      channelPerformance,
      agentPerformance,
      pipelineBreakdown,
      waTemplateInsights: state.waTemplates.map((t) => ({
        id: t.id,
        name: t.name,
        status: t.status,
        category: t.category,
        insights: t.insights,
      })),
    };
  }

  return {
    getState,
    save,
    listConversations,
    updateConversation,
    addMessage,
    markMessageDelivery,
    beginDelivery,
    applyMessageStatus,
    expirePendingMessages,
    findMessageByClientId,
    findOutgoingByWaId,
    receiveIncomingWaMessage,
    upsertWaContact,
    ingestMessagingHistory,
    applyPhoneNumberShare,
    backfillContactPhones,
    listUnresolvedLids,
    resolveContactPhone,
    setOwnIdentity,
    getHistorySyncStatus,
    setHistorySyncStatus,
    listHistoryChats,
    isHistoryStoreEmpty,
    findContactByPhone,
    evaluateIncomingAutomations,
    listContacts,
    createContact,
    updateContact,
    deleteContact,
    exportContactsCsv,
    importContactsCsv,
    createLabel,
    updateLabel,
    deleteLabel,
    createPipeline,
    createLead,
    updateLead,
    deleteLead,
    createCampaign,
    executeCampaign,
    deleteCampaign,
    updateAutoResponse,
    upsertChatAutomation,
    deleteChatAutomation,
    upsertChatbot,
    deleteChatbot,
    upsertQuickReply,
    deleteQuickReply,
    createWaTemplate,
    deleteWaTemplate,
    createInteractiveMessage,
    deleteInteractiveMessage,
    addWaSession,
    updateWaSession,
    deleteWaSession,
    updateAiSettings,
    buildReports,
  };
}
