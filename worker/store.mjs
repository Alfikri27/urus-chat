import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

    return state.conversations
      .filter((conv) => {
        const contact = state.contacts.find((c) => c.id === conv.contactId);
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
      status: senderType === 'customer' ? 'delivered' : 'sent',
      isInternal,
      createdAt: payload.createdAt || new Date().toISOString(),
      ...(payload.waMessageId ? { waMessageId: String(payload.waMessageId) } : {}),
      ...(payload.deliveredViaBaileys !== undefined
        ? { deliveredViaBaileys: Boolean(payload.deliveredViaBaileys) }
        : {}),
    };

    conv.messages.push(msg);
    if (!isInternal) {
      conv.lastMessageAt = msg.createdAt;
      if (senderType === 'customer') {
        conv.unreadCount = (conv.unreadCount || 0) + 1;
        if (conv.status === 'resolved') conv.status = 'open';
        if (!conv.assignedAgentId) conv.waitingRoom = true;
      } else {
        conv.unreadCount = 0;
      }
      if (contact) {
        contact.lastActiveAt = msg.createdAt;
      }
    }
    save();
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

  function findMessageByWaId(waMessageId) {
    const id = String(waMessageId || '');
    if (!id) return null;
    for (const conv of state.conversations) {
      const message = (conv.messages || []).find((m) => m.waMessageId === id);
      if (message) return { conversation: conv, message };
    }
    return null;
  }

  function findWhatsAppConversation(contactId) {
    return (
      state.conversations.find(
        (c) => c.contactId === contactId && (c.channelType === 'whatsapp' || c.channelId === 'ch-wa-1')
      ) || null
    );
  }

  function markMessageDelivery(conversationId, messageId, delivery = {}) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return null;
    const msg = (conv.messages || []).find((m) => m.id === messageId);
    if (!msg) return null;
    msg.deliveredViaBaileys = Boolean(delivery.deliveredViaBaileys);
    if (delivery.deliveredViaBaileys) {
      msg.status = 'sent';
      delete msg.deliveryError;
    } else if (delivery.reason) {
      msg.deliveryError = String(delivery.reason);
    }
    save();
    return { conversation: conv, message: msg };
  }

  function receiveIncomingWaMessage(payload = {}) {
    const waMessageId = String(payload.waMessageId || '').trim();
    if (waMessageId) {
      const existing = findMessageByWaId(waMessageId);
      if (existing) {
        return { ...existing, duplicate: true };
      }
    }

    const phoneRaw = String(payload.phone || '').trim();
    const phoneDigits = normalizePhoneDigits(phoneRaw);
    const phone = phoneDigits ? `+${phoneDigits}` : phoneRaw;
    if (!phone && !payload.remoteJid) return null;

    const channel =
      state.channels.find((c) => c.type === 'whatsapp') ||
      state.channels[0] || { id: 'ch-wa-1', type: 'whatsapp' };

    let contact = phone ? findContactByPhone(phone) : null;
    if (!contact) {
      contact = createContact({
        name: String(payload.pushName || phone || 'Pelanggan WA').trim(),
        phone: phone || String(payload.remoteJid || ''),
        channelId: channel.id,
        channelType: 'whatsapp',
      });
    } else if (payload.pushName && (!contact.name || contact.name === contact.phone || contact.name === 'Pelanggan WA')) {
      contact.name = String(payload.pushName).trim();
      save();
    }

    let conv = findWhatsAppConversation(contact.id);
    if (!conv) {
      const now = new Date().toISOString();
      conv = {
        id: makeId('conv'),
        contactId: contact.id,
        channelId: channel.id,
        channelType: 'whatsapp',
        status: 'open',
        assignedAgentId: null,
        waitingRoom: true,
        unreadCount: 0,
        labelIds: [...(contact.labelIds || [])],
        lastMessageAt: now,
        messages: [],
      };
      state.conversations.unshift(conv);
      save();
    }

    const result = addMessage(conv.id, {
      senderType: 'customer',
      senderName: contact.name,
      text: payload.text,
      type: payload.type || 'text',
      waMessageId: waMessageId || undefined,
      createdAt: payload.timestamp,
    });
    if (result) {
      const triggered = evaluateIncomingAutomations(result.conversation, payload.text);
      return { ...result, triggeredAutomations: triggered, duplicate: false };
    }
    return result;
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
    receiveIncomingWaMessage,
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
