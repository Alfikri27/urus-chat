import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { defaultEnv } from './env.mjs';
import { createStore } from './store.mjs';
import { createAiEngine } from './ai-engine.mjs';
import { createWaManager } from './wa-manager.mjs';
import { defaultMetaPath, ensureMeta, setBillingStatus } from './gemini-meta.mjs';
import { maybeRefreshPricing } from './gemini-pricing.mjs';
import {
  defaultUsagePath,
  ensureUsageStarted,
  recordGeminiUsage,
  summarizeGeminiUsage,
} from './gemini-usage.mjs';
import { buildSnapshot } from './mcp-snapshot.mjs';
import { extractIncomingText } from './wa-manager.mjs';
import { acquireProcessLock, releaseProcessLock } from './process-lock.mjs';
import { INTERNAL_HEADER, hasValidSessionCookie, isAuthConfigured, internalSecret, isInternalSecret } from './session-core.mjs';
import { loadAuthEnv } from './auth-env.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function isLocalOwner(req) {
  const ip = String(req.socket?.remoteAddress || '');
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function headerText(req, name) {
  const value = req.headers?.[name];
  if (Array.isArray(value)) return value.join(',').trim();
  return String(value || '').trim();
}

/** Caddy dan rewrite Next membuat permintaan publik terlihat dari 127.0.0.1. */
function cameThroughProxy(req) {
  const headers = req.headers || {};
  for (const key of Object.keys(headers)) {
    const name = key.toLowerCase();
    if (
      name.startsWith('x-forwarded-') ||
      name === 'forwarded' ||
      name === 'via' ||
      name === 'x-real-ip'
    ) {
      if (headerText(req, key)) return true;
    }
  }
  return Boolean(headerText(req, 'origin'));
}

function isDirectLocalRequest(req) {
  return isLocalOwner(req) && !cameThroughProxy(req);
}

function logCounts(event, fields) {
  const parts = Object.entries(fields).map(([key, value]) => `${key}=${value}`);
  console.log(`[urus-chat] ${event} ${parts.join(' ')}`);
}

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3912',
  'http://127.0.0.1:3912',
];

function allowedOrigins(authEnv) {
  const extra = String(authEnv.URUS_CHAT_ALLOWED_ORIGINS || '')
    .split(',')
    .map((v) => v.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

/** Produksi same-origin tidak butuh CORS. Hanya origin terdaftar yang boleh membaca dengan cookie. */
function setCorsHeaders(req, res, authEnv) {
  res.setHeader('Vary', 'Origin');
  const origin = headerText(req, 'origin');
  if (!origin || !allowedOrigins(authEnv).has(origin)) return;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cache-Control, Access-Control-Request-Private-Network');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
}

/** Cookie ikut terkirim otomatis, jadi permintaan tulis dari situs lain ditolak. */
function isTrustedWrite(req, authEnv) {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = headerText(req, 'origin');
  if (!origin || headerText(req, 'sec-fetch-site') === 'same-origin') return true;
  if (allowedOrigins(authEnv).has(origin)) return true;
  try {
    return new URL(origin).host === headerText(req, 'host');
  } catch {
    return false;
  }
}

/** Sesi pemilik (cookie) atau secret internal. Header X-Forwarded-* tidak memberi akses. */
function isAuthorizedRequest(req, authEnv) {
  if (isInternalSecret(headerText(req, INTERNAL_HEADER), authEnv)) return true;
  return hasValidSessionCookie(headerText(req, 'cookie'), authEnv) && isTrustedWrite(req, authEnv);
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });
  res.end(JSON.stringify(data));
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8', extraHeaders = {}) {
  res.writeHead(statusCode, { 'Content-Type': contentType, 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(text);
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 5 * 1024 * 1024) {
      throw new Error('Payload terlalu besar (maks 5MB)');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('Body JSON tidak valid');
  }
}

export function createAppServer(options = {}) {
  const port = Number(options.port || process.env.PORT || 3894);
  const env = options.env || defaultEnv;
  const authEnv = options.authEnv || process.env;
  const store = options.store || createStore(options.storeOptions);
  const usagePath = options.usagePath || defaultUsagePath();
  const metaPath = options.metaPath || defaultMetaPath();
  ensureMeta(metaPath);
  ensureUsageStarted(usagePath);
  const aiEngine =
    options.aiEngine ||
    createAiEngine({
      env,
      recordUsage: (response, meta) => recordGeminiUsage(usagePath, response, meta),
    });
  const waManager = options.waManager || createWaManager(options.waOptions);

  if (options.startJobs) {
    void maybeRefreshPricing(metaPath);
    const timer = setInterval(() => {
      void maybeRefreshPricing(metaPath);
    }, 6 * 60 * 60 * 1000);
    if (typeof timer.unref === 'function') timer.unref();
  }

  waManager.syncFromStoreSessions(store.getState().waSessions);

  if (options.startJobs) {
    const pendingTimer = setInterval(() => store.expirePendingMessages(), 30000);
    if (typeof pendingTimer.unref === 'function') pendingTimer.unref();
  }

  async function deliverMessage(conv, msg) {
    const contact = store.getState().contacts.find((c) => c.id === conv.contactId);
    const sessions = waManager.listSessions(store.getState().waSessions);
    const preferredId = conv.waSessionId || '';
    const connected = preferredId
      ? sessions.find((s) => s.id === preferredId && s.status === 'connected')
      : sessions.find((s) => s.status === 'connected');
    // Kirim ulang memakai ID yang sama supaya WhatsApp tidak menampilkan pesan ganda.
    const previousId = msg.waMessageId || '';
    store.beginDelivery(conv.id, msg.id, { waMessageId: previousId, waSessionId: connected?.id });
    let delivery = {
      deliveredViaBaileys: false,
      reason: preferredId ? 'conversation-session-not-connected' : 'session-not-connected',
    };
    if (connected && (contact?.phone || conv.remoteJid)) {
      try {
        const messageId = previousId || (await waManager.createMessageId?.(connected.id)) || '';
        if (messageId) store.beginDelivery(conv.id, msg.id, { waMessageId: messageId });
        delivery = await waManager.sendTextMessage(connected.id, contact?.phone || '', msg.text, {
          remoteJid: conv.remoteJid || '',
          ...(messageId ? { messageId } : {}),
        });
      } catch (err) {
        delivery = { deliveredViaBaileys: false, reason: err?.message || 'send-failed' };
      }
    }
    return store.markMessageDelivery(conv.id, msg.id, delivery);
  }

  function waSessionHandlers() {
    return {
      onStatusChange: (sid, st) => {
        store.updateWaSession(sid, { status: st.status, phone: st.phone });
      },
      onIncomingMessage: async (payload) => {
        const result = store.receiveIncomingWaMessage(payload);
        logCounts('incoming', {
          stored: result && !result.duplicate ? 1 : 0,
          duplicate: result?.duplicate ? 1 : 0,
          history: payload.fromHistory ? 1 : 0,
        });
      },
      onHistorySync: async (payload) => {
        const stats = store.ingestMessagingHistory(payload.sessionId, {
          ...payload,
          extractText: payload.extractText || extractIncomingText,
        });
        const prev = store.getHistorySyncStatus(payload.sessionId) || {};
        store.setHistorySyncStatus(payload.sessionId, {
          status: payload.isLatest ? 'history-received' : prev.status || 'history-received',
          contacts: (prev.contacts || 0) + stats.contacts,
          chats: (prev.chats || 0) + stats.chats,
          messages: (prev.messages || 0) + stats.messages,
          lastHistoryAt: new Date().toISOString(),
        });
        logCounts('history', {
          chats: stats.chats,
          contacts: stats.contacts,
          messages: stats.messages,
          skipped: stats.skipped,
          mappings: stats.mappings,
        });
      },
      onChats: async ({ sessionId, chats }) => {
        const stats = store.ingestMessagingHistory(sessionId, { chats, contacts: [], messages: [], extractText: extractIncomingText });
        logCounts('chats', { chats: stats.chats, skipped: stats.skipped });
      },
      onContacts: async ({ sessionId, contacts }) => {
        const stats = store.ingestMessagingHistory(sessionId, { chats: [], contacts, messages: [], extractText: extractIncomingText });
        logCounts('contacts', { contacts: stats.contacts, skipped: stats.skipped });
      },
      onMessageStatus: (update) => {
        store.applyMessageStatus(update);
      },
      getOutgoingText: (waMessageId) => store.findOutgoingByWaId(waMessageId)?.message.text || '',
      onOwnIdentity: async (own) => store.setOwnIdentity(own),
      listUnresolvedLids: () => store.listUnresolvedLids(),
      onLidResolved: async ({ lid, jid }) => store.resolveContactPhone(lid, jid),
      onPhoneShare: async (share) => {
        store.applyPhoneNumberShare(share);
      },
      onHistoryStatus: async (patch) => {
        store.setHistorySyncStatus(patch.sessionId, patch);
      },
      listHistoryChats: (sessionId) => store.listHistoryChats(sessionId),
      isHistoryStoreEmpty: (sessionId) => store.isHistoryStoreEmpty(sessionId),
      getHistorySyncStatus: (sessionId) => store.getHistorySyncStatus(sessionId),
    };
  }

  if (options.startJobs || options.restoreWaSessions) {
    void waManager.restoreSessions?.(store.getState().waSessions, waSessionHandlers());
  }

  const server = http.createServer(async (req, res) => {
    try {
      setCorsHeaders(req, res, authEnv);
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const pathname = urlObj.pathname.replace(/\/+$/, '') || '/';
      const method = req.method || 'GET';

      if (method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, { ok: true, status: 'ok' });
      }

      // Dua rute ini khusus proses lokal: dari luar tetap 403, lalu tetap wajib auth.
      if (method === 'GET' && pathname === '/api/mcp/snapshot' && !isDirectLocalRequest(req)) {
        return sendJson(res, 403, { error: 'Snapshot MCP hanya bisa dibaca langsung dari web server lokal.' });
      }
      if (method === 'POST' && pathname === '/api/wa/history-sync' && !isDirectLocalRequest(req)) {
        return sendJson(res, 403, { error: 'Pemulihan riwayat hanya bisa dipicu langsung dari worker lokal.' });
      }

      // Gerbang semua data. Env belum dikonfigurasi = tidak ada cookie/secret yang valid.
      if (/^\/api(\/|$)/.test(pathname) && !isAuthorizedRequest(req, authEnv)) {
        return sendJson(res, 401, { error: 'Tidak berwenang. Silakan login.' });
      }

      if (method === 'GET' && pathname === '/api/bootstrap') {
        const s = store.getState();
        return sendJson(res, 200, {
          ...s,
          waSessions: waManager.listSessions(s.waSessions),
          channelCredentials: env.getMaskedChannelCredentials(),
          geminiConfigured: env.hasGeminiKey(),
          reports: store.buildReports(),
        });
      }

      // === CONVERSATIONS ===
      if (method === 'GET' && pathname === '/api/conversations') {
        const items = store.listConversations({
          q: urlObj.searchParams.get('q') || '',
          tab: urlObj.searchParams.get('tab') || 'all',
          channelId: urlObj.searchParams.get('channelId') || '',
          labelId: urlObj.searchParams.get('labelId') || '',
          agentId: urlObj.searchParams.get('agentId') || '',
          sessionId: urlObj.searchParams.get('sessionId') || '',
        });
        return sendJson(res, 200, { conversations: items });
      }

      const convMatch = pathname.match(/^\/api\/conversations\/([^/]+)$/);
      if (convMatch) {
        const id = decodeURIComponent(convMatch[1]);
        if (method === 'GET') {
          const conv = store.getState().conversations.find((c) => c.id === id);
          if (!conv) return sendJson(res, 404, { error: 'Percakapan tidak ditemukan' });
          return sendJson(res, 200, {
            conversation: {
              ...conv,
              messages: [...(conv.messages || [])].sort(
                (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
              ),
            },
          });
        }
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const updated = store.updateConversation(id, body);
          if (!updated) return sendJson(res, 404, { error: 'Percakapan tidak ditemukan' });
          return sendJson(res, 200, { conversation: updated });
        }
      }

      const retryMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/messages\/([^/]+)\/retry$/);
      if (retryMatch && method === 'POST') {
        const id = decodeURIComponent(retryMatch[1]);
        const messageId = decodeURIComponent(retryMatch[2]);
        const conv = store.getState().conversations.find((c) => c.id === id);
        const msg = conv?.messages?.find((m) => m.id === messageId);
        if (!msg) return sendJson(res, 404, { error: 'Pesan tidak ditemukan' });
        if (msg.senderType !== 'agent' || msg.isInternal || conv.channelType !== 'whatsapp') {
          return sendJson(res, 400, { error: 'Pesan ini tidak bisa dikirim ulang' });
        }
        // Hanya pesan gagal. Pemeriksaan dan penandaan "pending" terjadi sinkron, jadi klik ganda ditolak.
        if (msg.status !== 'failed') {
          return sendJson(res, 409, { error: 'Pesan sedang dikirim atau sudah terkirim' });
        }
        const marked = await deliverMessage(conv, msg);
        return sendJson(res, 200, marked);
      }

      const convMsgMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/);
      if (convMsgMatch && method === 'POST') {
        const id = decodeURIComponent(convMsgMatch[1]);
        const body = await readJsonBody(req);
        const existing = store.findMessageByClientId(id, body.clientMessageId);
        if (existing) return sendJson(res, 200, existing);
        // Status pengiriman hanya boleh ditetapkan worker, bukan klien.
        const { status, deliveredViaBaileys, waMessageId, ...input } = body;
        const target = store.getState().conversations.find((c) => c.id === id);
        const viaWhatsApp =
          target?.channelType === 'whatsapp' && !body.isInternal && Boolean(String(body.text || '').trim());
        const result = store.addMessage(id, viaWhatsApp ? { ...input, status: 'pending' } : input);
        if (!result) return sendJson(res, 404, { error: 'Percakapan tidak ditemukan' });

        if (viaWhatsApp) {
          const marked = await deliverMessage(result.conversation, result.message);
          return sendJson(res, 201, marked || result);
        }

        return sendJson(res, 201, result);
      }

      const convSimMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/simulate-incoming$/);
      if (convSimMatch && method === 'POST') {
        const id = decodeURIComponent(convSimMatch[1]);
        const body = await readJsonBody(req);
        const text =
          String(body.text || '').trim() ||
          'Halo kak, boleh kirim katalog harga hampers & estimasi ongkir ke Jakarta?';
        const result = store.addMessage(id, {
          senderType: 'customer',
          text,
          type: body.type || 'text',
          isInternal: false,
        });
        if (!result) return sendJson(res, 404, { error: 'Percakapan tidak ditemukan' });
        const triggered = store.evaluateIncomingAutomations(result.conversation, text);
        return sendJson(res, 201, {
          conversation: result.conversation,
          incomingMessage: result.message,
          triggeredAutomations: triggered,
        });
      }

      const convAiMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/ai-suggest$/);
      if (convAiMatch && method === 'POST') {
        const id = decodeURIComponent(convAiMatch[1]);
        const s = store.getState();
        const conv = s.conversations.find((c) => c.id === id);
        if (!conv) return sendJson(res, 404, { error: 'Percakapan tidak ditemukan' });
        const contact = s.contacts.find((c) => c.id === conv.contactId);
        const result = await aiEngine.generateReplySuggestion({
          conversation: conv,
          contact,
          messages: conv.messages,
          aiSettings: s.aiSettings,
          source: 'saran-inbox',
        });
        return sendJson(res, 200, result);
      }

      if (method === 'GET' && pathname === '/api/mcp/snapshot') {
        const s = store.getState();
        return sendJson(
          res,
          200,
          buildSnapshot(
            {
              ...s,
              waSessions: waManager.listSessions(s.waSessions),
              reports: store.buildReports(),
            },
            new Date(),
            // Endpoint ini hanya untuk web server lokal; MCP di depannya wajib Bearer.
            { revealPhones: true }
          )
        );
      }

      if (method === 'GET' && pathname === '/api/wa/history-sync') {
        const sessions = waManager.listSessions(store.getState().waSessions);
        return sendJson(res, 200, {
          historySync: store.getHistorySyncStatus(),
          counts: {
            conversations: store.getState().conversations.length,
            contacts: store.getState().contacts.length,
          },
          sessions: sessions.map((s) => ({
            id: s.id,
            status: s.status,
            phone: s.phone,
            profileName: s.profileName,
          })),
        });
      }

      if (method === 'POST' && pathname === '/api/wa/history-sync') {
        const body = await readJsonBody(req);
        const sessions = waManager.listSessions(store.getState().waSessions);
        const targets = body.sessionId
          ? sessions.filter((s) => s.id === body.sessionId)
          : sessions.filter((s) => s.status === 'connected');
        const started = [];
        for (const session of targets) {
          store.setHistorySyncStatus(session.id, { status: 'recovering', requestedAt: new Date().toISOString() });
          void waManager.recoverHistory?.(session.id);
          started.push(session.id);
        }
        return sendJson(res, 202, { started, historySync: store.getHistorySyncStatus() });
      }

      if (method === 'GET' && pathname === '/api/gemini/usage') {
        if (options.startJobs) void maybeRefreshPricing(metaPath);
        const summary = summarizeGeminiUsage(usagePath, Date.now(), metaPath);
        return sendJson(res, 200, {
          ...summary,
          lastUsageAt: summary.updatedAt,
          checkedAt: new Date().toISOString(),
        });
      }

      if (method === 'PUT' && pathname === '/api/gemini/billing') {
        if (!isLocalOwner(req)) {
          return sendJson(res, 403, { error: 'Hanya pemilik di komputer ini yang boleh mengubah status API Gemini.' });
        }
        const body = await readJsonBody(req);
        try {
          setBillingStatus(metaPath, body.status);
        } catch (err) {
          return sendJson(res, err.status || 400, { error: err.message || 'Status tidak valid' });
        }
        return sendJson(res, 200, summarizeGeminiUsage(usagePath, Date.now(), metaPath));
      }

      if (method === 'POST' && (pathname === '/api/ai/preview' || pathname === '/api/ai/chatbot')) {
        const body = await readJsonBody(req);
        const text = String(body.text || '').trim();
        if (!text) return sendJson(res, 400, { error: 'Pesan preview wajib diisi.' });
        const result = await aiEngine.generatePreviewReply({
          text,
          aiSettings: store.getState().aiSettings,
          source: pathname === '/api/ai/chatbot' ? 'chatbot' : 'preview',
        });
        return sendJson(res, 200, result);
      }

      // === PIPELINES & LEADS ===
      if (method === 'GET' && pathname === '/api/pipelines') {
        const s = store.getState();
        return sendJson(res, 200, { pipelines: s.pipelines, leads: s.leads });
      }
      if (method === 'POST' && pathname === '/api/pipelines') {
        const body = await readJsonBody(req);
        const pipeline = store.createPipeline(body);
        return sendJson(res, 201, { pipeline });
      }
      if (method === 'POST' && pathname === '/api/leads') {
        const body = await readJsonBody(req);
        const lead = store.createLead(body);
        return sendJson(res, 201, { lead });
      }
      const leadMatch = pathname.match(/^\/api\/leads\/([^/]+)$/);
      if (leadMatch) {
        const id = decodeURIComponent(leadMatch[1]);
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const lead = store.updateLead(id, body);
          if (!lead) return sendJson(res, 404, { error: 'Lead tidak ditemukan' });
          return sendJson(res, 200, { lead });
        }
        if (method === 'DELETE') {
          const ok = store.deleteLead(id);
          if (!ok) return sendJson(res, 404, { error: 'Lead tidak ditemukan' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      // === CONTACTS & CSV & LABELS ===
      if (method === 'GET' && pathname === '/api/contacts/export.csv') {
        const csv = store.exportContactsCsv();
        return sendText(res, 200, csv, 'text/csv; charset=utf-8', {
          'Content-Disposition': 'attachment; filename="urus-chat-contacts.csv"',
        });
      }
      if (method === 'POST' && pathname === '/api/contacts/import-csv') {
        const body = await readJsonBody(req);
        const result = store.importContactsCsv(body.csv || '');
        return sendJson(res, 201, result);
      }
      if (method === 'GET' && pathname === '/api/contacts') {
        const contacts = store.listContacts({
          q: urlObj.searchParams.get('q') || '',
          channelId: urlObj.searchParams.get('channelId') || '',
          labelId: urlObj.searchParams.get('labelId') || '',
        });
        return sendJson(res, 200, { contacts });
      }
      if (method === 'POST' && pathname === '/api/contacts') {
        const body = await readJsonBody(req);
        const contact = store.createContact(body);
        return sendJson(res, 201, { contact });
      }
      const contactMatch = pathname.match(/^\/api\/contacts\/([^/]+)$/);
      if (contactMatch) {
        const id = decodeURIComponent(contactMatch[1]);
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const contact = store.updateContact(id, body);
          if (!contact) return sendJson(res, 404, { error: 'Kontak tidak ditemukan' });
          return sendJson(res, 200, { contact });
        }
        if (method === 'DELETE') {
          const ok = store.deleteContact(id);
          if (!ok) return sendJson(res, 404, { error: 'Kontak tidak ditemukan' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      if (method === 'GET' && pathname === '/api/labels') {
        return sendJson(res, 200, { labels: store.getState().labels });
      }
      if (method === 'POST' && pathname === '/api/labels') {
        const body = await readJsonBody(req);
        return sendJson(res, 201, { label: store.createLabel(body) });
      }
      const labelMatch = pathname.match(/^\/api\/labels\/([^/]+)$/);
      if (labelMatch) {
        const id = decodeURIComponent(labelMatch[1]);
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const label = store.updateLabel(id, body);
          if (!label) return sendJson(res, 404, { error: 'Label tidak ditemukan' });
          return sendJson(res, 200, { label });
        }
        if (method === 'DELETE') {
          const ok = store.deleteLabel(id);
          if (!ok) return sendJson(res, 404, { error: 'Label tidak ditemukan' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      // === CAMPAIGNS ===
      if (method === 'GET' && pathname === '/api/campaigns') {
        return sendJson(res, 200, { campaigns: store.getState().campaigns });
      }
      if (method === 'POST' && pathname === '/api/campaigns') {
        const body = await readJsonBody(req);
        const result = store.createCampaign(body);
        return sendJson(res, 201, result);
      }
      const cmpExecMatch = pathname.match(/^\/api\/campaigns\/([^/]+)\/execute$/);
      if (cmpExecMatch && method === 'POST') {
        const id = decodeURIComponent(cmpExecMatch[1]);
        const body = await readJsonBody(req);
        const result = store.executeCampaign(id, body);
        if (!result) return sendJson(res, 404, { error: 'Kampanye tidak ditemukan' });
        return sendJson(res, 200, result);
      }
      const cmpMatch = pathname.match(/^\/api\/campaigns\/([^/]+)$/);
      if (cmpMatch && method === 'DELETE') {
        const id = decodeURIComponent(cmpMatch[1]);
        const ok = store.deleteCampaign(id);
        if (!ok) return sendJson(res, 404, { error: 'Kampanye tidak ditemukan' });
        return sendJson(res, 200, { deleted: true, id });
      }

      // === AUTOMATIONS ===
      if (pathname === '/api/automations/auto-response') {
        if (method === 'GET') {
          return sendJson(res, 200, { autoResponse: store.getState().autoResponse });
        }
        if (method === 'PUT') {
          const body = await readJsonBody(req);
          return sendJson(res, 200, { autoResponse: store.updateAutoResponse(body) });
        }
      }

      if (pathname === '/api/automations/messages') {
        if (method === 'GET') {
          return sendJson(res, 200, { chatAutomations: store.getState().chatAutomations });
        }
        if (method === 'POST') {
          const body = await readJsonBody(req);
          return sendJson(res, 201, { automation: store.upsertChatAutomation(body) });
        }
      }
      const autoMsgMatch = pathname.match(/^\/api\/automations\/messages\/([^/]+)$/);
      if (autoMsgMatch) {
        const id = decodeURIComponent(autoMsgMatch[1]);
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const item = store.upsertChatAutomation(body, id);
          if (!item) return sendJson(res, 404, { error: 'Otomasi tidak ditemukan' });
          return sendJson(res, 200, { automation: item });
        }
        if (method === 'DELETE') {
          const ok = store.deleteChatAutomation(id);
          if (!ok) return sendJson(res, 404, { error: 'Otomasi tidak ditemukan' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      if (pathname === '/api/automations/chatbots') {
        if (method === 'GET') {
          return sendJson(res, 200, { chatbots: store.getState().chatbots });
        }
        if (method === 'POST') {
          const body = await readJsonBody(req);
          return sendJson(res, 201, { chatbot: store.upsertChatbot(body) });
        }
      }
      const botMatch = pathname.match(/^\/api\/automations\/chatbots\/([^/]+)$/);
      if (botMatch) {
        const id = decodeURIComponent(botMatch[1]);
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const item = store.upsertChatbot(body, id);
          if (!item) return sendJson(res, 404, { error: 'Chatbot tidak ditemukan' });
          return sendJson(res, 200, { chatbot: item });
        }
        if (method === 'DELETE') {
          const ok = store.deleteChatbot(id);
          if (!ok) return sendJson(res, 404, { error: 'Chatbot tidak ditemukan' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      // === TEMPLATES ===
      if (pathname === '/api/templates/quick-replies') {
        if (method === 'GET') {
          return sendJson(res, 200, { quickReplies: store.getState().quickReplies });
        }
        if (method === 'POST') {
          const body = await readJsonBody(req);
          return sendJson(res, 201, { quickReply: store.upsertQuickReply(body) });
        }
      }
      const qrMatch = pathname.match(/^\/api\/templates\/quick-replies\/([^/]+)$/);
      if (qrMatch) {
        const id = decodeURIComponent(qrMatch[1]);
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const item = store.upsertQuickReply(body, id);
          if (!item) return sendJson(res, 404, { error: 'Quick reply tidak ditemukan' });
          return sendJson(res, 200, { quickReply: item });
        }
        if (method === 'DELETE') {
          const ok = store.deleteQuickReply(id);
          if (!ok) return sendJson(res, 404, { error: 'Quick reply tidak ditemukan' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      if (pathname === '/api/templates/whatsapp') {
        if (method === 'GET') {
          return sendJson(res, 200, { waTemplates: store.getState().waTemplates });
        }
        if (method === 'POST') {
          const body = await readJsonBody(req);
          return sendJson(res, 201, { waTemplate: store.createWaTemplate(body) });
        }
      }
      const waTplMatch = pathname.match(/^\/api\/templates\/whatsapp\/([^/]+)$/);
      if (waTplMatch && method === 'DELETE') {
        const id = decodeURIComponent(waTplMatch[1]);
        const ok = store.deleteWaTemplate(id);
        if (!ok) return sendJson(res, 404, { error: 'Template WA tidak ditemukan' });
        return sendJson(res, 200, { deleted: true, id });
      }

      if (pathname === '/api/templates/interactive') {
        if (method === 'GET') {
          return sendJson(res, 200, { interactiveMessages: store.getState().interactiveMessages });
        }
        if (method === 'POST') {
          const body = await readJsonBody(req);
          return sendJson(res, 201, { interactiveMessage: store.createInteractiveMessage(body) });
        }
      }
      const intMatch = pathname.match(/^\/api\/templates\/interactive\/([^/]+)$/);
      if (intMatch && method === 'DELETE') {
        const id = decodeURIComponent(intMatch[1]);
        const ok = store.deleteInteractiveMessage(id);
        if (!ok) return sendJson(res, 404, { error: 'Pesan interaktif tidak ditemukan' });
        return sendJson(res, 200, { deleted: true, id });
      }

      // === CHANNELS, WA SESSIONS & AI SETTINGS ===
      if (method === 'GET' && pathname === '/api/channels') {
        const s = store.getState();
        return sendJson(res, 200, {
          channels: s.channels,
          waSessions: waManager.listSessions(s.waSessions),
          channelCredentials: env.getMaskedChannelCredentials(),
          aiSettings: s.aiSettings,
          geminiConfigured: env.hasGeminiKey(),
        });
      }

      const credMatch = pathname.match(/^\/api\/channels\/credentials\/([^/]+)$/);
      if (credMatch && method === 'PUT') {
        const channelKey = decodeURIComponent(credMatch[1]);
        const body = await readJsonBody(req);
        const masked = env.saveChannelCredentials(channelKey, body);
        return sendJson(res, 200, { channelKey, credentials: masked });
      }

      if (method === 'PUT' && pathname === '/api/settings/ai') {
        const body = await readJsonBody(req);
        const updated = store.updateAiSettings(body);
        return sendJson(res, 200, { aiSettings: updated, geminiConfigured: env.hasGeminiKey() });
      }

      if (pathname === '/api/wa/sessions') {
        if (method === 'GET') {
          return sendJson(res, 200, { waSessions: waManager.listSessions(store.getState().waSessions) });
        }
        if (method === 'POST') {
          const body = await readJsonBody(req);
          const session = store.addWaSession(body);
          waManager.syncFromStoreSessions(store.getState().waSessions);
          return sendJson(res, 201, { session });
        }
      }

      const waActionMatch = pathname.match(/^\/api\/wa\/sessions\/([^/]+)\/(connect|disconnect)$/);
      if (waActionMatch && method === 'POST') {
        const id = decodeURIComponent(waActionMatch[1]);
        const action = waActionMatch[2];
        const session = store.getState().waSessions.find((item) => item.id === id);
        if (!session) return sendJson(res, 404, { error: 'Perangkat WA tidak ditemukan' });

        if (action === 'connect') {
          const runtime = await waManager.startSession(session, waSessionHandlers());
          return sendJson(res, 200, { session: runtime });
        }
        const runtime = await waManager.disconnectSession(id, { removeAuth: false });
        store.updateWaSession(id, { status: 'disconnected' });
        return sendJson(res, 200, { session: runtime });
      }

      const waDelMatch = pathname.match(/^\/api\/wa\/sessions\/([^/]+)$/);
      if (waDelMatch && method === 'DELETE') {
        const id = decodeURIComponent(waDelMatch[1]);
        await waManager.disconnectSession(id, { removeAuth: true });
        const ok = store.deleteWaSession(id);
        if (!ok) return sendJson(res, 404, { error: 'Perangkat WA tidak ditemukan' });
        return sendJson(res, 200, { deleted: true, id });
      }

      // === REPORTS ===
      if (method === 'GET' && pathname === '/api/reports') {
        const report = store.buildReports({
          from: urlObj.searchParams.get('from') || '',
          to: urlObj.searchParams.get('to') || '',
        });
        return sendJson(res, 200, report);
      }

      return sendJson(res, 404, { error: `Endpoint tidak ditemukan: ${method} ${pathname}` });
    } catch (err) {
      logCounts('request-error', { status: 400 });
      return sendJson(res, 400, { error: err?.message || 'Terjadi kesalahan server' });
    }
  });

  return { server, store, env, waManager, aiEngine };
}

const isDirectRun =
  (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) ||
  // PM2 menjalankan file lewat ProcessContainerFork, jadi argv[1] bukan server.mjs.
  process.env.pm_id !== undefined;

if (isDirectRun) {
  const port = Number(process.env.PORT || 3894);
  const host = process.env.HOST || '127.0.0.1';
  loadAuthEnv();
  if (!isAuthConfigured() || !internalSecret()) {
    console.warn('[urus-chat] env login belum lengkap: akses data ditolak sampai secrets/auth.env diisi.');
  }
  const sessionsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sessions');
  const lock = acquireProcessLock(sessionsDir);
  if (!lock.ok) {
    console.error(
      `[urus-chat] ${new Date().toISOString()} worker kedua ditolak sebelum membuka WhatsApp. Lock masih dipegang proses lain.`
    );
    process.exit(1);
  }
  const releaseLock = () => {
    releaseProcessLock(sessionsDir);
  };
  process.on('exit', releaseLock);
  const { server, waManager } = createAppServer({ port, startJobs: true });
  const stop = async () => {
    try {
      await waManager.shutdown?.();
    } catch {
      // abaikan
    }
    releaseLock();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => {
    void stop();
  });
  process.on('SIGTERM', () => {
    void stop();
  });
  server.listen(port, host, () => {
    console.log(`[Urus Chat Worker] Aktif di http://127.0.0.1:${port}`);
  });
}
