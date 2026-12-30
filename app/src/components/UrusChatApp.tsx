'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  Clock,
  Filter,
  Headphones,
  HelpCircle,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  MessageCircleMore,
  MessageSquareText,
  Puzzle,
  Settings,
  SquarePen,
  TrendingUp,
  UserCircle,
  X,
} from 'lucide-react';
import type {
  Agent,
  AiSettings,
  AppDataState,
  AutoResponseConfig,
  ChannelCredentialsMap,
  ChatAutomation,
  ChatbotFlow,
  ConfirmRequest,
  ConversationStatus,
  InteractiveTemplate,
  LeadStatus,
  MenuKey,
  WaTemplate,
  WorkspaceProfile,
} from '@/lib/types';
import {
  computeBroadcastTargetCount,
  createInitialMockState,
  generateLocalAiSuggestion,
  getInitials,
  makeClientId,
  maskSecretClient,
  parseContactsCsv,
} from '@/lib/mock-data';
import {
  DEFAULT_WORKER_URL,
  getSavedWorkerUrl,
  setSavedWorkerUrl,
  tryBootstrapFromWorker,
  workerRequest,
} from '@/lib/api-client';
import { ConfirmModal } from './ConfirmModal';
import { mergeLocalOutgoing } from '@/lib/delivery';
import type { ChatMessage } from '@/lib/types';
import { notifyGeminiUsageChanged } from '@/lib/gemini-cost';
import { InboxModule } from './modules/InboxModule';
import { WaAccountBanner } from './WaAccountBanner';
import { PipelineModule } from './modules/PipelineModule';
import { ContactsModule } from './modules/ContactsModule';
import { CampaignsModule } from './modules/CampaignsModule';
import { AutomationsModule } from './modules/AutomationsModule';
import { TemplatesModule } from './modules/TemplatesModule';
import { ChannelsModule } from './modules/ChannelsModule';
import { ReportsModule } from './modules/ReportsModule';
import { SettingsModule, type SettingsSubTab } from './modules/SettingsModule';

const NAV_ITEMS: Array<{
  key: MenuKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  dotBlue?: boolean;
}> = [
  { key: 'inbox', label: 'Pesan', icon: MessageCircleMore },
  { key: 'pipeline', label: 'Pipelead', icon: Filter },
  { key: 'chatbot', label: 'Chatbot Automation', icon: Bot },
  { key: 'contacts', label: 'Kontak', icon: UserCircle },
  { key: 'campaigns', label: 'Kampanye', icon: Megaphone },
  { key: 'whatsapp_api', label: 'WhatsApp API', icon: MessageSquareText },
  { key: 'reports', label: 'Laporan', icon: TrendingUp },
  { key: 'integrations', label: 'Integrasi Akun', icon: Puzzle, dotBlue: true },
  { key: 'settings', label: 'Pengaturan', icon: Settings },
];

export function UrusChatApp() {
  const [state, setState] = useState<AppDataState>(() => createInitialMockState());
  const [activeMenu, setActiveMenu] = useState<MenuKey>('inbox');
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>('akun');
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [waSessionFilter, setWaSessionFilter] = useState('all');
  const [qrModalSessionId, setQrModalSessionId] = useState<string | null>(null);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showAppGridMenu, setShowAppGridMenu] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [workerUrl, setWorkerUrl] = useState<string>(DEFAULT_WORKER_URL);
  const [workerOnline, setWorkerOnline] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [workspaceProfile, setWorkspaceProfile] = useState<WorkspaceProfile>({
    name: 'TERNAK SOSMED',
    phone: '082291675691',
    email: 'admin@uruschat.id',
    brandSubtitle: 'Urus Chat',
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const apply = () => {
      const height = window.visualViewport?.height || window.innerHeight;
      document.documentElement.style.setProperty('--urus-app-height', `${Math.round(height)}px`);
    };
    apply();
    window.visualViewport?.addEventListener('resize', apply);
    window.visualViewport?.addEventListener('scroll', apply);
    window.addEventListener('resize', apply);
    return () => {
      window.visualViewport?.removeEventListener('resize', apply);
      window.visualViewport?.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
    };
  }, []);

  const syncWithWorker = useCallback(async (urlToUse: string) => {
    const remote = await tryBootstrapFromWorker(urlToUse);
    if (remote) {
      // Ensure new Contact fields always default to string
      const normalized: AppDataState = {
        ...remote,
        contacts: remote.contacts.map((c) => ({
          ...c,
          alamat: c.alamat ?? '',
          tanggalLahir: c.tanggalLahir ?? '',
          perusahaan: c.perusahaan ?? '',
          jabatan: c.jabatan ?? '',
        })),
      };
      setState(normalized);
      setWorkerOnline(true);
      return true;
    }
    setWorkerOnline(false);
    return false;
  }, []);

  useEffect(() => {
    const saved = getSavedWorkerUrl();
    setWorkerUrl(saved);
    void syncWithWorker(saved);
  }, [syncWithWorker]);

  // Poll sesi WhatsApp agar QR Baileys live muncul dan status tersambung terbarui.
  useEffect(() => {
    if (!workerOnline) return;
    let failures = 0;
    const timer = setInterval(async () => {
      try {
        const res = await workerRequest<{ waSessions: AppDataState['waSessions'] }>(workerUrl, '/api/wa/sessions', { method: 'GET' }, 5000);
        if (res && Array.isArray(res.waSessions)) {
          failures = 0;
          setState((prev) => ({ ...prev, waSessions: res.waSessions }));
        }
      } catch {
        // gangguan sesaat diabaikan; setelah tiga kali, status tidak boleh tetap "Terhubung"
        failures += 1;
        if (failures >= 3) {
          setState((prev) => ({
            ...prev,
            waSessions: prev.waSessions.map((s) =>
              s.status === 'connected'
                ? { ...s, status: 'disconnected' as const, online: false, lastError: 'Server WhatsApp tidak terjangkau.' }
                : s
            ),
          }));
        }
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [workerOnline, workerUrl]);

  // Poll percakapan dan kontak agar pesan WA masuk muncul tanpa refresh.
  useEffect(() => {
    if (!workerOnline) return;
    const timer = setInterval(async () => {
      try {
        const [convRes, contactRes] = await Promise.all([
          workerRequest<{ conversations: AppDataState['conversations'] }>(workerUrl, '/api/conversations', { method: 'GET' }, 5000),
          workerRequest<{ contacts: AppDataState['contacts'] }>(workerUrl, '/api/contacts', { method: 'GET' }, 5000),
        ]);
        setState((prev) => ({
          ...prev,
          conversations: Array.isArray(convRes.conversations)
            ? mergeLocalOutgoing(prev.conversations, convRes.conversations)
                .map((c) => ({
                  ...c,
                  messages: [...(c.messages || [])].sort(
                    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                  ),
                  unreadCount: c.id === selectedConvId ? 0 : c.unreadCount,
                }))
                .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
            : prev.conversations,
          contacts: Array.isArray(contactRes.contacts)
            ? contactRes.contacts.map((c) => ({
                ...c,
                alamat: c.alamat ?? '',
                tanggalLahir: c.tanggalLahir ?? '',
                perusahaan: c.perusahaan ?? '',
                jabatan: c.jabatan ?? '',
              }))
            : prev.contacts,
        }));
        const selected = convRes.conversations?.find((c) => c.id === selectedConvId);
        if (selected && selected.unreadCount > 0 && selectedConvId) {
          void workerRequest(workerUrl, `/api/conversations/${selectedConvId}`, {
            method: 'PATCH',
            body: JSON.stringify({ markRead: true }),
          }).catch(() => undefined);
        }
      } catch {
        // abaikan gangguan sesaat
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [workerOnline, workerUrl, selectedConvId]);

  const totalUnread = state.conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  const qrModalSession = qrModalSessionId
    ? state.waSessions.find((s) => s.id === qrModalSessionId) || null
    : null;

  async function handleBannerConnect(sessionId: string) {
    setQrModalSessionId(sessionId);
    await handleConnectWaSession(sessionId);
  }

  function navigateToSettings(tab: SettingsSubTab) {
    setSettingsTab(tab);
    setActiveMenu('settings');
    setDrawerOpen(false);
  }

  // === HANDLERS ===
  async function handleSelectConversation(convId: string | null) {
    setSelectedConvId(convId);
    if (!convId) return;
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId ? { ...c, unreadCount: 0 } : c
      ),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/conversations/${convId}`, {
          method: 'PATCH',
          body: JSON.stringify({ markRead: true }),
        });
      } catch {
        // already applied locally
      }
    }
  }

  async function refreshConversations() {
    const convRes = await workerRequest<{ conversations: AppDataState['conversations'] }>(
      workerUrl,
      '/api/conversations',
      { method: 'GET' },
      5000
    );
    if (Array.isArray(convRes.conversations)) {
      setState((prev) => ({
        ...prev,
        conversations: mergeLocalOutgoing(prev.conversations, convRes.conversations),
      }));
    }
  }

  function patchMessage(convId: string, messageId: string, patch: Partial<ChatMessage>) {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)) }
          : c
      ),
    }));
  }

  /** Kirim pesan lokal ke worker. clientMessageId membuat permintaan ulang tidak menggandakan pesan. */
  async function postMessage(convId: string, message: ChatMessage) {
    const viaWhatsApp =
      !message.isInternal &&
      state.conversations.find((c) => c.id === convId)?.channelType === 'whatsapp';
    const failed: Partial<ChatMessage> = { status: 'failed', deliveryError: 'worker-unreachable' };
    if (!workerOnline) {
      if (viaWhatsApp) patchMessage(convId, message.id, failed);
      return;
    }
    try {
      await workerRequest(
        workerUrl,
        `/api/conversations/${convId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            text: message.text,
            isInternal: message.isInternal,
            type: message.type,
            interactive: message.interactive,
            templateName: message.templateName,
            clientMessageId: message.clientMessageId,
          }),
        },
        45000
      );
      await refreshConversations();
    } catch {
      // Bila worker sudah menerimanya, polling mengganti pesan lokal ini dengan status aslinya.
      if (viaWhatsApp) patchMessage(convId, message.id, failed);
    }
  }

  async function handleSendMessage(
    convId: string,
    payload: {
      text: string;
      isInternal: boolean;
      type?: 'text' | 'interactive' | 'template' | 'media';
      interactive?: InteractiveTemplate;
      templateName?: string;
    }
  ) {
    const now = new Date().toISOString();
    const viaWhatsApp =
      !payload.isInternal &&
      state.conversations.find((c) => c.id === convId)?.channelType === 'whatsapp';
    const id = makeClientId('msg');
    const localMsg: ChatMessage = {
      id,
      clientMessageId: id,
      localOnly: true,
      senderType: 'agent',
      senderName: state.agents[0]?.name || 'Sidiq Rahman',
      type: payload.type || 'text',
      text: payload.text,
      interactive: payload.interactive,
      templateName: payload.templateName,
      status: viaWhatsApp ? 'pending' : 'sent',
      isInternal: payload.isInternal,
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              unreadCount: 0,
              lastMessageAt: payload.isInternal ? c.lastMessageAt : now,
              messages: [...c.messages, localMsg],
            }
          : c
      ),
    }));

    await postMessage(convId, localMsg);
  }

  async function handleRetryMessage(convId: string, messageId: string) {
    const message = state.conversations
      .find((c) => c.id === convId)
      ?.messages.find((m) => m.id === messageId);
    if (!message) return;
    patchMessage(convId, messageId, { status: 'pending', deliveredViaBaileys: undefined, deliveryError: undefined });
    if (message.localOnly) {
      await postMessage(convId, { ...message, status: 'pending' });
      return;
    }
    try {
      await workerRequest(
        workerUrl,
        `/api/conversations/${convId}/messages/${messageId}/retry`,
        { method: 'POST', body: '{}' },
        45000
      );
    } catch {
      showToast('Kirim ulang belum berhasil. Periksa koneksi lalu coba lagi.');
    }
    try {
      await refreshConversations();
    } catch {
      patchMessage(convId, messageId, { status: 'failed', deliveryError: 'worker-unreachable' });
    }
  }

  async function handleUpdateConversation(
    convId: string,
    patch: { assignedAgentId?: string | null; status?: ConversationStatus; labelIds?: string[] }
  ) {
    setState((prev) => {
      const targetConv = prev.conversations.find((c) => c.id === convId);
      const nextConvs = prev.conversations.map((c) => {
        if (c.id !== convId) return c;
        const assigned =
          patch.assignedAgentId !== undefined ? patch.assignedAgentId : c.assignedAgentId;
        const status = patch.status || c.status;
        return {
          ...c,
          assignedAgentId: assigned,
          status,
          waitingRoom: !assigned && status !== 'resolved',
          labelIds: patch.labelIds !== undefined ? patch.labelIds : c.labelIds,
        };
      });
      const nextContacts =
        patch.labelIds && targetConv
          ? prev.contacts.map((ct) =>
              ct.id === targetConv.contactId ? { ...ct, labelIds: patch.labelIds! } : ct
            )
          : prev.contacts;
      return { ...prev, conversations: nextConvs, contacts: nextContacts };
    });

    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/conversations/${convId}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
      } catch {
        // ignore
      }
    }
  }

  async function handleSimulateIncoming(convId: string, customText?: string) {
    const sampleText =
      customText ||
      'Halo kak, saya mau tanya katalog harga hampers 30 box dan apakah bisa kirim besok ke Jakarta?';

    if (workerOnline) {
      try {
        const res = await workerRequest<{ conversation: AppDataState['conversations'][number] }>(
          workerUrl,
          `/api/conversations/${convId}/simulate-incoming`,
          { method: 'POST', body: JSON.stringify({ text: sampleText }) }
        );
        setState((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === convId ? res.conversation : c
          ),
        }));
        showToast('Simulasi pesan masuk & evaluasi otomasi selesai.');
        return;
      } catch {
        // fallback local
      }
    }

    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) => {
        if (c.id !== convId) return c;
        const contact = prev.contacts.find((ct) => ct.id === c.contactId);
        const incoming = {
          id: makeClientId('msg'),
          senderType: 'customer' as const,
          senderName: contact?.name || 'Pelanggan',
          type: 'text' as const,
          text: sampleText,
          status: 'delivered' as const,
          isInternal: false,
          createdAt: now,
        };
        const extras = [];
        const matchedBot = prev.chatbots.find(
          (b) =>
            b.isActive &&
            b.triggers.some((t) =>
              t.keywords.some((kw) => sampleText.toLowerCase().includes(kw.toLowerCase()))
            )
        );
        if (matchedBot) {
          const tpl = prev.interactiveMessages[0];
          extras.push({
            id: makeClientId('msg'),
            senderType: 'agent' as const,
            senderName: `Chatbot · ${matchedBot.name}`,
            type: tpl ? ('interactive' as const) : ('text' as const),
            text: tpl ? tpl.body : prev.autoResponse.online.message,
            interactive: tpl,
            status: 'sent' as const,
            isInternal: false,
            createdAt: new Date(Date.now() + 500).toISOString(),
          });
        } else if (prev.autoResponse.online.enabled) {
          extras.push({
            id: makeClientId('msg'),
            senderType: 'agent' as const,
            senderName: 'Balasan Otomatis',
            type: 'text' as const,
            text: prev.autoResponse.online.message,
            status: 'sent' as const,
            isInternal: false,
            createdAt: new Date(Date.now() + 500).toISOString(),
          });
        }
        return {
          ...c,
          status: c.status === 'resolved' ? 'open' : c.status,
          lastMessageAt: now,
          messages: [...c.messages, incoming, ...extras],
        };
      }),
    }));
    showToast('Simulasi pesan masuk dijalankan (Mode Pratinjau Lokal).');
  }

  async function handleAiSuggest(convId: string) {
    if (workerOnline) {
      try {
        const result = await workerRequest<{ suggestion: string; source: string; modelUsed: string }>(
          workerUrl,
          `/api/conversations/${convId}/ai-suggest`,
          { method: 'POST', body: '{}' },
          12000
        );
        if (result.source === 'gemini') notifyGeminiUsageChanged();
        return result;
      } catch {
        // fallback local
      }
    }
    const conv = state.conversations.find((c) => c.id === convId);
    const contact = conv ? state.contacts.find((ct) => ct.id === conv.contactId) : null;
    const lastCust = conv
      ? [...conv.messages].reverse().find((m) => m.senderType === 'customer' && !m.isInternal)
      : null;
    return {
      suggestion: generateLocalAiSuggestion(
        contact?.name || 'Kak',
        lastCust?.text || '',
        state.aiSettings.businessName
      ),
      source: 'fallback',
      modelUsed: 'local-smart-fallback',
    };
  }

  async function handleCreatePipeline(payload: {
    name: string;
    description: string;
    stages: string[];
  }) {
    const palette = ['#16A34A', '#2563EB', '#D97706', '#7C3AED', '#0F766E'];
    let created = {
      id: makeClientId('pipe'),
      name: payload.name,
      description: payload.description,
      stages: payload.stages.map((s, idx) => ({
        id: makeClientId('stg'),
        name: s,
        color: palette[idx % palette.length],
      })),
    };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ pipeline: typeof created }>(workerUrl, '/api/pipelines', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        created = res.pipeline;
      } catch {
        // fallback local
      }
    }
    setState((prev) => ({ ...prev, pipelines: [...prev.pipelines, created] }));
    showToast(`Pipelead "${created.name}" berhasil dibuat.`);
  }

  async function handleCreateLead(payload: {
    pipelineId: string;
    stageId: string;
    contactId: string;
    conversationId?: string | null;
    title: string;
    value: number;
    assignedAgentId?: string | null;
    notes?: string;
  }) {
    const now = new Date().toISOString();
    let created = {
      id: makeClientId('lead'),
      pipelineId: payload.pipelineId,
      stageId: payload.stageId,
      contactId: payload.contactId,
      conversationId: payload.conversationId || null,
      title: payload.title,
      value: payload.value,
      status: 'open' as LeadStatus,
      assignedAgentId: payload.assignedAgentId || state.agents[0]?.id || null,
      notes: payload.notes || '',
      createdAt: now,
      updatedAt: now,
    };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ lead: typeof created }>(workerUrl, '/api/leads', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        created = res.lead;
      } catch {
        // fallback local
      }
    }
    setState((prev) => ({ ...prev, leads: [created, ...prev.leads] }));
    showToast(`Lead "${created.title}" ditambahkan ke Pipelead.`);
  }

  async function handleUpdateLead(
    leadId: string,
    patch: { stageId?: string; status?: LeadStatus }
  ) {
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === leadId ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l
      ),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/leads/${leadId}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
      } catch {
        // ignore
      }
    }
  }

  async function handleDeleteLead(leadId: string) {
    setState((prev) => ({ ...prev, leads: prev.leads.filter((l) => l.id !== leadId) }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/leads/${leadId}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Lead dihapus dari Pipelead.');
  }

  async function handleCreateContact(payload: {
    name: string;
    phone: string;
    email: string;
    channelId: string;
    labelIds: string[];
    notes: string;
    alamat?: string;
    tanggalLahir?: string;
    perusahaan?: string;
    jabatan?: string;
  }) {
    const ch = state.channels.find((c) => c.id === payload.channelId) || state.channels[0];
    const now = new Date().toISOString();
    let created = {
      id: makeClientId('cnt'),
      ...payload,
      alamat: payload.alamat || '',
      tanggalLahir: payload.tanggalLahir || '',
      perusahaan: payload.perusahaan || '',
      jabatan: payload.jabatan || '',
      channelType: ch.type,
      lastActiveAt: now,
      createdAt: now,
    };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ contact: typeof created }>(workerUrl, '/api/contacts', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        created = {
          ...res.contact,
          alamat: res.contact.alamat ?? '',
          tanggalLahir: res.contact.tanggalLahir ?? '',
          perusahaan: res.contact.perusahaan ?? '',
          jabatan: res.contact.jabatan ?? '',
        };
      } catch {
        // fallback local
      }
    }
    setState((prev) => ({ ...prev, contacts: [created, ...prev.contacts] }));
    showToast(`Kontak "${created.name}" berhasil ditambahkan.`);
  }

  async function handleUpdateContact(
    id: string,
    patch: {
      name?: string;
      phone?: string;
      email?: string;
      channelId?: string;
      labelIds?: string[];
      notes?: string;
      alamat?: string;
      tanggalLahir?: string;
      perusahaan?: string;
      jabatan?: string;
    }
  ) {
    setState((prev) => {
      const ch = patch.channelId ? prev.channels.find((c) => c.id === patch.channelId) : null;
      return {
        ...prev,
        contacts: prev.contacts.map((c) =>
          c.id === id
            ? {
                ...c,
                ...patch,
                channelType: ch ? ch.type : c.channelType,
              }
            : c
        ),
        conversations: patch.labelIds
          ? prev.conversations.map((conv) =>
              conv.contactId === id ? { ...conv, labelIds: patch.labelIds! } : conv
            )
          : prev.conversations,
      };
    });
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/contacts/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
      } catch {
        // ignore
      }
    }
    showToast('Perubahan profil kontak disimpan.');
  }

  async function handleDeleteContact(id: string) {
    setState((prev) => ({ ...prev, contacts: prev.contacts.filter((c) => c.id !== id) }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/contacts/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Kontak dihapus.');
  }

  async function handleImportCsv(csvText: string): Promise<number> {
    if (workerOnline) {
      try {
        const res = await workerRequest<{ imported: number; contacts: AppDataState['contacts'] }>(
          workerUrl,
          '/api/contacts/import-csv',
          { method: 'POST', body: JSON.stringify({ csv: csvText }) }
        );
        const norm = res.contacts.map((c) => ({
          ...c,
          alamat: c.alamat ?? '',
          tanggalLahir: c.tanggalLahir ?? '',
          perusahaan: c.perusahaan ?? '',
          jabatan: c.jabatan ?? '',
        }));
        setState((prev) => ({ ...prev, contacts: [...norm, ...prev.contacts] }));
        return res.imported;
      } catch {
        // fallback local
      }
    }
    const created = parseContactsCsv(csvText, state);
    setState((prev) => ({ ...prev, contacts: [...created, ...prev.contacts] }));
    return created.length;
  }

  async function handleCreateLabel(payload: { name: string; color: string }) {
    let created = { id: makeClientId('lbl'), ...payload };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ label: typeof created }>(workerUrl, '/api/labels', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        created = res.label;
      } catch {
        // ignore
      }
    }
    setState((prev) => ({ ...prev, labels: [...prev.labels, created] }));
    showToast(`Label "${created.name}" ditambahkan.`);
  }

  async function handleUpdateLabel(id: string, patch: { name: string; color: string }) {
    setState((prev) => ({
      ...prev,
      labels: prev.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/labels/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
      } catch {
        // ignore
      }
    }
    showToast('Label diperbarui.');
  }

  async function handleDeleteLabel(id: string) {
    setState((prev) => ({
      ...prev,
      labels: prev.labels.filter((l) => l.id !== id),
      contacts: prev.contacts.map((c) => ({
        ...c,
        labelIds: c.labelIds.filter((lid) => lid !== id),
      })),
      conversations: prev.conversations.map((c) => ({
        ...c,
        labelIds: c.labelIds.filter((lid) => lid !== id),
      })),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/labels/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Label dihapus.');
  }

  async function handleCreateCampaign(payload: {
    title: string;
    channelId: string;
    templateId: string;
    message: string;
    labelIds: string[];
    excludeLabelIds: string[];
    broadcastTime: string;
    delaySeconds: number;
    dryRun: boolean;
    action: 'draft' | 'send';
  }) {
    const targets = computeBroadcastTargetCount(
      state.contacts,
      payload.labelIds,
      payload.excludeLabelIds
    );
    const status =
      payload.action === 'draft'
        ? 'draft'
        : payload.dryRun
        ? 'simulated'
        : payload.broadcastTime
        ? 'pending'
        : 'sent';
    let created = {
      id: makeClientId('cmp'),
      title: payload.title,
      channelId: payload.channelId,
      templateId: payload.templateId,
      message: payload.message,
      labelIds: payload.labelIds,
      excludeLabelIds: payload.excludeLabelIds,
      broadcastTime: payload.broadcastTime,
      delaySeconds: payload.delaySeconds,
      dryRun: payload.dryRun,
      status: status as AppDataState['campaigns'][number]['status'],
      stats: {
        totalTarget: targets,
        sentCount: status === 'simulated' || status === 'sent' ? targets : 0,
        deliveredCount: status === 'simulated' || status === 'sent' ? targets : 0,
        readCount: 0,
      },
      createdAt: new Date().toISOString(),
    };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ campaign: typeof created }>(workerUrl, '/api/campaigns', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        created = res.campaign;
      } catch {
        // ignore
      }
    }
    setState((prev) => ({ ...prev, campaigns: [created, ...prev.campaigns] }));
    showToast(`Broadcast "${created.title}" tersimpan (${created.status}).`);
  }

  async function handleExecuteCampaign(id: string, dryRun: boolean) {
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => {
        if (c.id !== id) return c;
        const targets = computeBroadcastTargetCount(prev.contacts, c.labelIds, c.excludeLabelIds);
        return {
          ...c,
          dryRun,
          status: dryRun ? 'simulated' : 'sent',
          stats: {
            totalTarget: targets,
            sentCount: targets,
            deliveredCount: targets,
            readCount: dryRun ? 0 : Math.floor(targets * 0.7),
          },
        };
      }),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/campaigns/${id}/execute`, {
          method: 'POST',
          body: JSON.stringify({ dryRun }),
        });
      } catch {
        // ignore
      }
    }
    showToast(dryRun ? 'Simulasi broadcast selesai dijalankan.' : 'Broadcast dijalankan.');
  }

  async function handleDeleteCampaign(id: string) {
    setState((prev) => ({ ...prev, campaigns: prev.campaigns.filter((c) => c.id !== id) }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/campaigns/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Broadcast dihapus.');
  }

  async function handleSaveAutoResponse(cfg: AutoResponseConfig) {
    setState((prev) => ({ ...prev, autoResponse: cfg }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, '/api/automations/auto-response', {
          method: 'PUT',
          body: JSON.stringify(cfg),
        });
      } catch {
        // ignore
      }
    }
    showToast('Pengaturan Balasan Otomatis & Jam Kerja WIB disimpan.');
  }

  async function handleSaveChatAutomation(item: Omit<ChatAutomation, 'id'>, id?: string) {
    if (id) {
      setState((prev) => ({
        ...prev,
        chatAutomations: prev.chatAutomations.map((a) => (a.id === id ? { ...item, id } : a)),
      }));
      if (workerOnline) {
        try {
          await workerRequest(workerUrl, `/api/automations/messages/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(item),
          });
        } catch {
          // ignore
        }
      }
      showToast('Pesan Otomatis diperbarui.');
      return;
    }
    let created: ChatAutomation = { ...item, id: makeClientId('auto') };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ automation: ChatAutomation }>(
          workerUrl,
          '/api/automations/messages',
          { method: 'POST', body: JSON.stringify(item) }
        );
        created = res.automation;
      } catch {
        // ignore
      }
    }
    setState((prev) => ({ ...prev, chatAutomations: [created, ...prev.chatAutomations] }));
    showToast('Pesan Otomatis baru dibuat.');
  }

  async function handleDeleteChatAutomation(id: string) {
    setState((prev) => ({
      ...prev,
      chatAutomations: prev.chatAutomations.filter((a) => a.id !== id),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/automations/messages/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Pesan Otomatis dihapus.');
  }

  async function handleSaveChatbot(item: Omit<ChatbotFlow, 'id'>, id?: string) {
    const nowIso = new Date().toISOString();
    if (id) {
      setState((prev) => ({
        ...prev,
        chatbots: prev.chatbots.map((b) =>
          b.id === id ? { ...b, ...item, id, updatedAt: nowIso } : b
        ),
      }));
      if (workerOnline) {
        try {
          await workerRequest(workerUrl, `/api/automations/chatbots/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(item),
          });
        } catch {
          // ignore
        }
      }
      showToast('Flow Chatbot diperbarui.');
      return;
    }
    let created: ChatbotFlow = {
      ...item,
      id: makeClientId('bot'),
      createdBy: workspaceProfile.name,
      updatedAt: nowIso,
    };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ chatbot: ChatbotFlow }>(
          workerUrl,
          '/api/automations/chatbots',
          { method: 'POST', body: JSON.stringify(item) }
        );
        created = { ...res.chatbot, createdBy: workspaceProfile.name, updatedAt: nowIso };
      } catch {
        // ignore
      }
    }
    setState((prev) => ({ ...prev, chatbots: [created, ...prev.chatbots] }));
    showToast('Flow Chatbot baru disimpan.');
  }

  async function handleDeleteChatbot(id: string) {
    setState((prev) => ({ ...prev, chatbots: prev.chatbots.filter((b) => b.id !== id) }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/automations/chatbots/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Flow Chatbot dihapus.');
  }

  async function handleSaveQuickReply(
    payload: { alias: string; title: string; text: string },
    id?: string
  ) {
    const cleanAlias = payload.alias.startsWith('/') ? payload.alias : `/${payload.alias}`;
    const normPayload = { ...payload, alias: cleanAlias };
    if (id) {
      setState((prev) => ({
        ...prev,
        quickReplies: prev.quickReplies.map((q) => (q.id === id ? { ...normPayload, id } : q)),
      }));
      if (workerOnline) {
        try {
          await workerRequest(workerUrl, `/api/templates/quick-replies/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(normPayload),
          });
        } catch {
          // ignore
        }
      }
      showToast('Balasan cepat diperbarui.');
      return;
    }
    let created = { ...normPayload, id: makeClientId('qr') };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ quickReply: typeof created }>(
          workerUrl,
          '/api/templates/quick-replies',
          { method: 'POST', body: JSON.stringify(normPayload) }
        );
        created = res.quickReply;
      } catch {
        // ignore
      }
    }
    setState((prev) => ({ ...prev, quickReplies: [created, ...prev.quickReplies] }));
    showToast(`Balasan cepat ${created.alias} ditambahkan.`);
  }

  async function handleDeleteQuickReply(id: string) {
    setState((prev) => ({ ...prev, quickReplies: prev.quickReplies.filter((q) => q.id !== id) }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/templates/quick-replies/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Balasan cepat dihapus.');
  }

  async function handleCreateWaTemplate(payload: {
    name: string;
    category: WaTemplate['category'];
    language: string;
    header: string;
    body: string;
    footer: string;
  }) {
    let created: WaTemplate = {
      id: makeClientId('watpl'),
      ...payload,
      name: payload.name.toLowerCase().replace(/\s+/g, '_'),
      status: 'PENDING',
      insights: { sent: 0, delivered: 0, read: 0, clicked: 0 },
      createdAt: new Date().toISOString(),
    };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ waTemplate: WaTemplate }>(
          workerUrl,
          '/api/templates/whatsapp',
          { method: 'POST', body: JSON.stringify(payload) }
        );
        created = res.waTemplate;
      } catch {
        // ignore
      }
    }
    setState((prev) => ({ ...prev, waTemplates: [created, ...prev.waTemplates] }));
    showToast(`Template WA "${created.name}" dibuat.`);
  }

  async function handleDeleteWaTemplate(id: string) {
    setState((prev) => ({ ...prev, waTemplates: prev.waTemplates.filter((t) => t.id !== id) }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/templates/whatsapp/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Template WA dihapus.');
  }

  async function handleCreateInteractive(payload: Omit<InteractiveTemplate, 'id'>) {
    let created: InteractiveTemplate = { ...payload, id: makeClientId('int') };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ interactiveMessage: InteractiveTemplate }>(
          workerUrl,
          '/api/templates/interactive',
          { method: 'POST', body: JSON.stringify(payload) }
        );
        created = res.interactiveMessage;
      } catch {
        // ignore
      }
    }
    setState((prev) => ({
      ...prev,
      interactiveMessages: [created, ...prev.interactiveMessages],
    }));
    showToast(`Pesan interaktif "${created.name}" disimpan.`);
  }

  async function handleDeleteInteractive(id: string) {
    setState((prev) => ({
      ...prev,
      interactiveMessages: prev.interactiveMessages.filter((i) => i.id !== id),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/templates/interactive/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Pesan interaktif dihapus.');
  }

  async function handleAddWaSession(payload: { name: string; phone: string }) {
    let created = {
      id: makeClientId('wa'),
      name: payload.name,
      phone: payload.phone,
      status: 'disconnected' as const,
      updatedAt: new Date().toISOString(),
    };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ session: typeof created }>(workerUrl, '/api/wa/sessions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        created = res.session;
      } catch {
        // ignore
      }
    }
    setState((prev) => ({ ...prev, waSessions: [...prev.waSessions, created] }));
    showToast(`Perangkat WA "${created.name}" ditambahkan.`);
  }

  async function handleConnectWaSession(id: string) {
    if (workerOnline) {
      try {
        const res = await workerRequest<{ session: AppDataState['waSessions'][number] }>(
          workerUrl,
          `/api/wa/sessions/${id}/connect`,
          { method: 'POST', body: '{}' },
          8000
        );
        setState((prev) => ({
          ...prev,
          waSessions: prev.waSessions.map((s) => (s.id === id ? res.session : s)),
        }));
        showToast(
          res.session.status === 'connected'
            ? 'WhatsApp sudah terhubung.'
            : res.session.status === 'qr'
              ? 'QR WhatsApp siap dipindai.'
              : 'Memulai sesi WhatsApp Baileys — siapkan scan QR.'
        );
        return;
      } catch {
        // fallback local
      }
    }
    setState((prev) => ({
      ...prev,
      waSessions: prev.waSessions.map((s) =>
        s.id === id ? { ...s, status: 'qr', updatedAt: new Date().toISOString() } : s
      ),
    }));
    showToast('Mode Pratinjau: jalankan worker lokal port 3894 untuk QR Baileys aktif.');
  }

  async function handleDisconnectWaSession(id: string) {
    setState((prev) => ({
      ...prev,
      waSessions: prev.waSessions.map((s) =>
        s.id === id
          ? { ...s, status: 'disconnected', qrDataUrl: null, updatedAt: new Date().toISOString() }
          : s
      ),
    }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/wa/sessions/${id}/disconnect`, {
          method: 'POST',
          body: '{}',
        });
      } catch {
        // ignore
      }
    }
    showToast('Koneksi perangkat WhatsApp diputus.');
  }

  async function handleDeleteWaSession(id: string) {
    setState((prev) => ({ ...prev, waSessions: prev.waSessions.filter((s) => s.id !== id) }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/wa/sessions/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    showToast('Perangkat WhatsApp dihapus.');
  }

  async function handleSaveChannelCredentials<K extends keyof ChannelCredentialsMap>(
    channelKey: K,
    patch: NonNullable<ChannelCredentialsMap[K]>
  ) {
    const maskedLocal = { ...patch } as Record<string, unknown>;
    for (const k of ['accessToken', 'verifyToken', 'appSecret', 'pageAccessToken', 'webhookSecret', 'apiKey']) {
      if (typeof maskedLocal[k] === 'string' && maskedLocal[k]) {
        maskedLocal[k] = maskSecretClient(maskedLocal[k] as string);
      }
    }
    if (workerOnline) {
      try {
        const res = await workerRequest<{ credentials: ChannelCredentialsMap[K] }>(
          workerUrl,
          `/api/channels/credentials/${channelKey}`,
          { method: 'PUT', body: JSON.stringify(patch) }
        );
        setState((prev) => ({
          ...prev,
          channelCredentials: { ...prev.channelCredentials, [channelKey]: res.credentials },
        }));
        showToast('Kredensial channel disimpan aman di secrets/channels.json.');
        return;
      } catch {
        // fallback local
      }
    }
    setState((prev) => ({
      ...prev,
      channelCredentials: {
        ...prev.channelCredentials,
        [channelKey]: maskedLocal as ChannelCredentialsMap[K],
      },
    }));
    showToast('Kredensial disimpan (masked di tampilan lokal).');
  }

  async function handleSaveAiSettings(settings: AiSettings) {
    setState((prev) => ({ ...prev, aiSettings: settings }));
    if (workerOnline) {
      try {
        await workerRequest(workerUrl, '/api/settings/ai', {
          method: 'PUT',
          body: JSON.stringify(settings),
        });
      } catch {
        // ignore
      }
    }
    showToast('Pengaturan AI Gemini disimpan.');
  }

  async function handleUpdateWorkerUrl(url: string) {
    const saved = setSavedWorkerUrl(url);
    setWorkerUrl(saved);
    const ok = await syncWithWorker(saved);
    showToast(
      ok
        ? `Berhasil terhubung ke Worker (${saved}).`
        : `Worker tidak terjangkau di ${saved}. Menggunakan Mode Pratinjau Lokal.`
    );
  }

  function handleAddAgent(payload: { name: string; role: string; email: string }) {
    const newAgent: Agent = {
      id: makeClientId('agent'),
      name: payload.name,
      role: payload.role || 'CS Agent',
      email: payload.email,
      avatar: getInitials(payload.name),
      online: true,
    };
    setState((prev) => ({ ...prev, agents: [...prev.agents, newAgent] }));
    showToast(`Agen "${newAgent.name}" ditambahkan.`);
  }

  function handleDeleteAgent(id: string) {
    setState((prev) => ({ ...prev, agents: prev.agents.filter((a) => a.id !== id) }));
    showToast('Agen dihapus.');
  }

  function handleSaveWorkspaceProfile(profile: WorkspaceProfile) {
    setWorkspaceProfile(profile);
    showToast('Profil akun berhasil diperbarui.');
  }

  function requestLogout() {
    setDrawerOpen(false);
    setConfirmReq({
      title: 'Keluar dari Urus Chat?',
      message: 'Anda perlu memasukkan email dan password lagi untuk membuka percakapan. WhatsApp tetap terhubung.',
      confirmLabel: 'Ya, Keluar',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await fetch('/api/auth/logout', { method: 'POST' });
          if (!res.ok) throw new Error('logout');
          window.location.replace('/login');
        } catch {
          showToast('Belum bisa keluar. Periksa koneksi lalu coba lagi.');
        }
      },
    });
  }

  const currentNav = NAV_ITEMS.find((n) => n.key === activeMenu) || NAV_ITEMS[0];
  const unreadConvs = state.conversations.filter((c) => c.unreadCount > 0);
  const mobileChatOpen = activeMenu === 'inbox' && Boolean(selectedConvId);

  // Tombol Back Android: tutup lapisan paling atas; hanya daftar chat utama yang keluar aplikasi.
  useBackLayer(activeMenu !== 'inbox', () => setActiveMenu('inbox'));
  useBackLayer(mobileChatOpen, () => setSelectedConvId(null));
  useBackLayer(drawerOpen, () => setDrawerOpen(false));
  useBackLayer(showNotifMenu, () => setShowNotifMenu(false));
  useBackLayer(showAppGridMenu, () => setShowAppGridMenu(false));
  useBackLayer(Boolean(qrModalSession && qrModalSession.status !== 'connected'), () => setQrModalSessionId(null));
  const disconnectedSession =
    state.waSessions.find((session) => session.status !== 'connected') || state.waSessions[0] || null;

  return (
    <div
      className="flex h-dvh w-full max-w-full flex-col overflow-hidden bg-[#F3F4F6] text-[#111827]"
      style={{ height: 'var(--urus-app-height, 100dvh)' }}
    >
      {/* TOP HEADER BAR (56px, FULL-WIDTH WHITE, PERSIS SOCIALCHAT) */}
      <header
        className={`relative z-20 h-14 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-2 lg:flex lg:px-0 ${
          mobileChatOpen ? 'hidden' : 'flex'
        }`}
      >
        {/* Left: Logo + Compose Button */}
        <div className="flex items-center min-w-0">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="mr-1.5 flex lg:hidden h-9 w-9 items-center justify-center rounded-lg text-[#374151] hover:bg-[#F3F4F6]"
            aria-label="Buka menu navigasi"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Logo container aligned with 64px left rail on desktop */}
          <button
            type="button"
            onClick={() => {
              setActiveMenu('inbox');
              setSelectedConvId(null);
            }}
            title="Urus Chat — Beranda"
            aria-label="Urus Chat Beranda"
            className="flex h-14 w-auto lg:w-16 shrink-0 items-center justify-center gap-2 lg:gap-0 lg:border-r lg:border-[#E5E7EB] px-1 lg:px-0"
          >
            <img
              src="/logo-urus-chat.svg"
              alt="Urus Chat"
              className="h-8 w-8 shrink-0 rounded-lg"
            />
            <span className="lg:hidden text-sm font-bold text-[#111827] truncate">
              {currentNav.label}
            </span>
          </button>

          {/* Compose / New Message icon button */}
          <button
            type="button"
            onClick={() => {
              setActiveMenu('inbox');
              if (state.conversations[0]) {
                void handleSelectConversation(state.conversations[0].id);
              }
            }}
            title="Buat Pesan Baru"
            aria-label="Buat Pesan Baru"
            className="ml-2 hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-[#374151] hover:bg-[#F3F4F6] hover:text-[#16A34A] transition-colors"
          >
            <SquarePen className="h-[18px] w-[18px]" />
          </button>
        </div>

        {/* Right: Utility icons + Workspace Profile */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 pr-1 sm:pr-4">
          {/* Worker / Preview subtle status pill on md+ */}
          <button
            type="button"
            onClick={() => navigateToSettings('api_key')}
            title={workerOnline ? 'Worker Port 3894 Terhubung' : 'Mode Pratinjau Lokal (Klik atur Worker)'}
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors mr-1 ${
              workerOnline
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280] hover:bg-[#F3F4F6]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                workerOnline ? 'bg-[#16A34A]' : 'bg-[#F97316]'
              }`}
            />
            <span>{workerOnline ? 'Worker 3894' : 'Pratinjau Lokal'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateToSettings('otomatisasi')}
            title="Jam Kerja & Balasan Otomatis"
            aria-label="Jam Kerja"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors"
          >
            <Clock className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => showToast('Tim Support Urus Chat aktif Senin–Sabtu 08:00–17:00 WIB.')}
            title="Hubungi Support"
            aria-label="Support"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors"
          >
            <Headphones className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMenu('inbox');
              setSelectedConvId(null);
            }}
            title="Pusat Bantuan & Panduan Mulai"
            aria-label="Bantuan"
            className="hidden md:flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors"
          >
            <HelpCircle className="h-[18px] w-[18px]" />
          </button>

          {/* Notifications Bell + Green Badge */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifMenu((v) => !v);
                setShowAppGridMenu(false);
              }}
              title="Notifikasi"
              aria-label="Notifikasi"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors"
            >
              <Bell className="h-[18px] w-[18px]" />
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#16A34A] px-1 text-[9px] font-bold text-white">
                {totalUnread > 9 ? '9+' : totalUnread || '9+'}
              </span>
            </button>
            {showNotifMenu && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-xl z-50">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111827]">Notifikasi Pesan</span>
                  <button
                    type="button"
                    onClick={() => setShowNotifMenu(false)}
                    className="text-[#6B7280] hover:text-[#111827]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {unreadConvs.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#6B7280]">
                    Semua percakapan sudah dibaca.
                  </p>
                ) : (
                  <div className="max-h-60 space-y-1.5 overflow-y-auto">
                    {unreadConvs.map((conv) => {
                      const ct = state.contacts.find((c) => c.id === conv.contactId);
                      const lastMsg = conv.messages[conv.messages.length - 1];
                      return (
                        <button
                          key={conv.id}
                          type="button"
                          onClick={() => {
                            setActiveMenu('inbox');
                            void handleSelectConversation(conv.id);
                            setShowNotifMenu(false);
                          }}
                          className="flex w-full items-start gap-2.5 rounded-lg p-2 text-left hover:bg-[#F3F4F6]"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-xs font-bold text-[#15803D]">
                            {getInitials(ct?.name || 'UC')}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-semibold text-[#111827]">
                                {ct?.name || 'Pelanggan'}
                              </span>
                              <span className="rounded-full bg-[#16A34A] px-1.5 py-0.5 text-[9px] font-bold text-white">
                                {conv.unreadCount}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-[#6B7280]">
                              {lastMsg?.text || 'Pesan baru'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* App Grid */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowAppGridMenu((v) => !v);
                setShowNotifMenu(false);
              }}
              title="Menu Aplikasi Urus Chat"
              aria-label="App Grid"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors"
            >
              <LayoutGrid className="h-[18px] w-[18px]" />
            </button>
            {showAppGridMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-xl z-50">
                <div className="mb-2 text-xs font-bold text-[#111827]">Modul Urus Chat</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveMenu(item.key);
                          setShowAppGridMenu(false);
                        }}
                        className={`flex flex-col items-center gap-1 rounded-lg p-2 text-center transition-colors ${
                          activeMenu === item.key
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="text-[10px] font-medium leading-tight">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Workspace Profile */}
          <button
            type="button"
            onClick={() => navigateToSettings('akun')}
            title={`${workspaceProfile.name} — ${workspaceProfile.brandSubtitle}`}
            className="ml-1 flex items-center gap-2 rounded-full border border-transparent py-1 pl-1 pr-2 hover:border-[#E5E7EB] hover:bg-[#F9FAFB] transition-colors"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#16A34A] to-[#15803D] text-xs font-bold text-white shadow-xs">
              {getInitials(workspaceProfile.name)}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <div className="max-w-[130px] truncate text-xs font-bold text-[#111827]">
                {workspaceProfile.name}
              </div>
              <div className="text-[10px] font-medium text-[#16A34A]">
                {workspaceProfile.brandSubtitle}
              </div>
            </div>
          </button>
        </div>
      </header>

      <div className={mobileChatOpen ? 'hidden lg:block' : ''}>
        <WaAccountBanner
          sessions={state.waSessions}
          selectedSessionId={waSessionFilter}
          onSelectSession={setWaSessionFilter}
          onConnect={(id) => void handleBannerConnect(id)}
        />
      </div>
      {mobileChatOpen && disconnectedSession && disconnectedSession.status !== 'connected' && (
        <button
          type="button"
          data-testid="wa-disconnect-strip"
          onClick={() => void handleBannerConnect(disconnectedSession.id)}
          className="flex h-8 w-full shrink-0 items-center gap-2 border-b border-[#FECACA] bg-[#FEF2F2] px-3 text-left lg:hidden"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#DC2626]" />
          <span className="truncate text-[11px] font-semibold text-[#B91C1C]">Terputus · Sambungkan</span>
        </button>
      )}

      {/* BODY: SLIM WHITE LEFT ICON RAIL (64px) + MAIN VIEWPORT */}
      <div className="flex min-h-0 flex-1 w-full max-w-full overflow-hidden">
        {/* SLIM WHITE LEFT ICON RAIL (64px on Desktop) — 9 IKON PERSIS SOCIALCHAT */}
        <aside className="hidden lg:flex w-16 shrink-0 flex-col items-center border-r border-[#E5E7EB] bg-white py-3 z-20">
          <nav className="flex flex-1 flex-col items-center gap-2 w-full px-2" aria-label="Navigasi Utama">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeMenu === item.key;
              return (
                <div key={item.key} className="group relative flex items-center justify-center w-full">
                  <button
                    type="button"
                    onClick={() => setActiveMenu(item.key)}
                    aria-label={item.label}
                    title={item.label}
                    className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-all ${
                      active
                        ? 'bg-[#16A34A] text-white shadow-sm'
                        : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]'
                    }`}
                  >
                    <Icon className="h-[20px] w-[20px]" />
                    {item.dotBlue && (
                      <span
                        className={`absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 ${
                          active ? 'border-[#16A34A] bg-[#60A5FA]' : 'border-white bg-[#3B82F6]'
                        }`}
                      />
                    )}
                    {item.key === 'inbox' && totalUnread > 0 && !active && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#16A34A] px-1 text-[9px] font-bold text-white">
                        {totalUnread > 9 ? '9+' : totalUnread}
                      </span>
                    )}
                  </button>

                  {/* Green SocialChat Tooltip on hover */}
                  <span className="pointer-events-none invisible absolute left-[calc(100%+10px)] z-50 whitespace-nowrap rounded-md bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-md transition-all group-hover:visible group-hover:opacity-100">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={requestLogout}
            aria-label="Keluar"
            title="Keluar"
            className="mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-[20px] w-[20px]" />
          </button>
        </aside>

        {/* MOBILE DRAWER (< lg) */}
        {drawerOpen && (
          <div
            className="fixed inset-0 z-40 flex lg:hidden bg-black/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          >
            <div
              className="flex w-72 max-w-[84vw] flex-col bg-white text-[#111827] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <img src="/logo-urus-chat.svg" alt="Urus Chat" className="h-8 w-8 rounded-lg" />
                  <div>
                    <div className="text-sm font-bold text-[#111827]">Urus Chat</div>
                    <div className="text-[11px] text-[#6B7280]">{workspaceProfile.name}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
                  aria-label="Tutup menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Menu Mobile">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveMenu(item.key);
                        setDrawerOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-[#16A34A] text-white shadow-xs'
                          : 'text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                      {item.dotBlue && (
                        <span className="ml-auto h-2 w-2 rounded-full bg-[#3B82F6]" />
                      )}
                      {item.key === 'inbox' && totalUnread > 0 && (
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            active ? 'bg-white text-[#16A34A]' : 'bg-[#16A34A] text-white'
                          }`}
                        >
                          {totalUnread}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="border-t border-[#E5E7EB] px-3 py-2">
                <button
                  type="button"
                  onClick={requestLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Keluar</span>
                </button>
              </div>
              <div className="border-t border-[#E5E7EB] px-4 py-3 text-xs text-[#6B7280] flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    workerOnline ? 'bg-[#16A34A]' : 'bg-[#F97316]'
                  }`}
                />
                <span>{workerOnline ? 'Terhubung Worker 3894' : 'Mode Pratinjau Lokal'}</span>
              </div>
            </div>
          </div>
        )}

        {/* MAIN MODULE VIEWPORT */}
        <main
          className={`relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden ${
            mobileChatOpen ? 'overflow-hidden pb-0' : 'overflow-y-auto pb-14 lg:pb-0'
          }`}
        >
          {activeMenu === 'inbox' && (
            <InboxModule
              state={state}
              workspaceName={workspaceProfile.name}
              workerUrl={workerUrl}
              onConfirm={setConfirmReq}
              selectedConvId={selectedConvId}
              onSelectConversation={(id) => void handleSelectConversation(id)}
              onSendMessage={handleSendMessage}
              onRetryMessage={handleRetryMessage}
              onUpdateConversation={handleUpdateConversation}
              onSimulateIncoming={handleSimulateIncoming}
              onAiSuggest={handleAiSuggest}
              onUpdateContact={handleUpdateContact}
              onCreateLead={handleCreateLead}
              onUpdateLead={handleUpdateLead}
              onGoToIntegrations={() => setActiveMenu('integrations')}
              onGoToAgents={() => navigateToSettings('agen')}
              waSessionFilter={waSessionFilter}
            />
          )}

          {activeMenu === 'pipeline' && (
            <PipelineModule
              state={state}
              onConfirm={setConfirmReq}
              onCreatePipeline={handleCreatePipeline}
              onCreateLead={handleCreateLead}
              onUpdateLead={handleUpdateLead}
              onDeleteLead={handleDeleteLead}
            />
          )}

          {activeMenu === 'chatbot' && (
            <AutomationsModule
              state={state}
              workerUrl={workerUrl}
              workerOnline={workerOnline}
              onConfirm={setConfirmReq}
              onSaveChatbot={handleSaveChatbot}
              onDeleteChatbot={handleDeleteChatbot}
              onSaveAiSettings={handleSaveAiSettings}
            />
          )}

          {activeMenu === 'contacts' && (
            <ContactsModule
              state={state}
              onConfirm={setConfirmReq}
              onCreateContact={handleCreateContact}
              onUpdateContact={handleUpdateContact}
              onDeleteContact={handleDeleteContact}
              onImportCsv={handleImportCsv}
              onCreateLabel={handleCreateLabel}
              onUpdateLabel={handleUpdateLabel}
              onDeleteLabel={handleDeleteLabel}
            />
          )}

          {activeMenu === 'campaigns' && (
            <CampaignsModule
              state={state}
              onConfirm={setConfirmReq}
              onCreateCampaign={handleCreateCampaign}
              onExecuteCampaign={handleExecuteCampaign}
              onDeleteCampaign={handleDeleteCampaign}
              onSaveChatAutomation={handleSaveChatAutomation}
              onDeleteChatAutomation={handleDeleteChatAutomation}
              onCreateInteractive={handleCreateInteractive}
              onDeleteInteractive={handleDeleteInteractive}
            />
          )}

          {activeMenu === 'whatsapp_api' && (
            <TemplatesModule
              state={state}
              onConfirm={setConfirmReq}
              onSaveQuickReply={handleSaveQuickReply}
              onDeleteQuickReply={handleDeleteQuickReply}
              onCreateWaTemplate={handleCreateWaTemplate}
              onDeleteWaTemplate={handleDeleteWaTemplate}
            />
          )}

          {activeMenu === 'reports' && <ReportsModule state={state} />}

          {activeMenu === 'integrations' && (
            <ChannelsModule
              state={state}
              workerUrl={workerUrl}
              workerOnline={workerOnline}
              onConfirm={setConfirmReq}
              onAddWaSession={handleAddWaSession}
              onConnectWaSession={handleConnectWaSession}
              onDisconnectWaSession={handleDisconnectWaSession}
              onDeleteWaSession={handleDeleteWaSession}
              onSaveChannelCredentials={handleSaveChannelCredentials}
            />
          )}

          {activeMenu === 'settings' && (
            <SettingsModule
              state={state}
              initialSubTab={settingsTab}
              workspaceProfile={workspaceProfile}
              workerUrl={workerUrl}
              workerOnline={workerOnline}
              onConfirm={setConfirmReq}
              onSaveWorkspaceProfile={handleSaveWorkspaceProfile}
              onSaveAutoResponse={handleSaveAutoResponse}
              onAddAgent={handleAddAgent}
              onDeleteAgent={handleDeleteAgent}
              onCreateLabel={handleCreateLabel}
              onUpdateLabel={handleUpdateLabel}
              onDeleteLabel={handleDeleteLabel}
              onSaveAiSettings={handleSaveAiSettings}
              onUpdateWorkerUrl={handleUpdateWorkerUrl}
            />
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM QUICK NAV (< lg) */}
      <nav
        className={`fixed bottom-0 left-0 right-0 z-30 h-14 items-center justify-around border-t border-[#E5E7EB] bg-white px-1 lg:hidden ${
          mobileChatOpen ? 'hidden' : 'flex'
        }`}
        aria-label="Navigasi Cepat HP"
      >
        {[
          { key: 'inbox' as MenuKey, label: 'Pesan', icon: MessageCircleMore },
          { key: 'pipeline' as MenuKey, label: 'Pipelead', icon: Filter },
          { key: 'contacts' as MenuKey, label: 'Kontak', icon: UserCircle },
          { key: 'campaigns' as MenuKey, label: 'Kampanye', icon: Megaphone },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeMenu === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveMenu(item.key)}
              aria-label={item.label}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold ${
                active ? 'text-[#16A34A]' : 'text-[#6B7280]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Menu Lainnya"
          className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-[#6B7280]"
        >
          <Menu className="h-4 w-4" />
          <span>Lainnya</span>
        </button>
      </nav>

      {/* TOAST FEEDBACK */}
      {toast && (
        <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 max-w-xs rounded-xl border border-[#BBF7D0] bg-[#111827] px-4 py-2.5 text-xs font-medium text-white shadow-xl">
          {toast}
        </div>
      )}

      {qrModalSession && qrModalSession.status !== 'connected' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" data-testid="wa-qr-modal">
          <div className="w-full max-w-sm rounded-2xl border border-[#BBF7D0] bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#111827]">Sambungkan WhatsApp</p>
              <button
                type="button"
                onClick={() => setQrModalSessionId(null)}
                className="rounded-lg px-2 py-1 text-xs text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                Tutup
              </button>
            </div>
            {qrModalSession.qrDataUrl ? (
              <img
                src={qrModalSession.qrDataUrl}
                alt={`QR ${qrModalSession.name}`}
                className="mx-auto h-48 w-48 rounded-lg border border-[#E5E7EB] bg-white p-2"
              />
            ) : (
              <p className="py-8 text-center text-xs text-[#6B7280]">
                {workerOnline ? 'Menunggu QR Baileys...' : 'Aktifkan Worker 3894 untuk QR'}
              </p>
            )}
            <p className="mt-3 text-xs text-[#374151]">
              Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat, lalu pindai QR ini.
            </p>
          </div>
        </div>
      )}

      {/* CONFIRM MODAL TERPUSAT */}
      <ConfirmModal request={confirmReq} onClose={() => setConfirmReq(null)} />
    </div>
  );
}
