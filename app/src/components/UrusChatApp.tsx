'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bot,
  Inbox,
  KanbanSquare,
  LayoutTemplate,
  Megaphone,
  Menu,
  Radio,
  Users,
  X,
} from 'lucide-react';
import type {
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
} from '@/lib/types';
import {
  computeBroadcastTargetCount,
  createInitialMockState,
  generateLocalAiSuggestion,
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
import { InboxModule } from './modules/InboxModule';
import { PipelineModule } from './modules/PipelineModule';
import { ContactsModule } from './modules/ContactsModule';
import { CampaignsModule } from './modules/CampaignsModule';
import { AutomationsModule } from './modules/AutomationsModule';
import { TemplatesModule } from './modules/TemplatesModule';
import { ChannelsModule } from './modules/ChannelsModule';
import { ReportsModule } from './modules/ReportsModule';

const NAV_ITEMS: Array<{ key: MenuKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'inbox', label: 'Kotak Masuk', icon: Inbox },
  { key: 'pipeline', label: 'Pipeline', icon: KanbanSquare },
  { key: 'contacts', label: 'Kontak', icon: Users },
  { key: 'campaigns', label: 'Kampanye', icon: Megaphone },
  { key: 'automations', label: 'Otomasi', icon: Bot },
  { key: 'templates', label: 'Template', icon: LayoutTemplate },
  { key: 'channels', label: 'Saluran', icon: Radio },
  { key: 'reports', label: 'Laporan', icon: BarChart3 },
];

export function UrusChatApp() {
  const [state, setState] = useState<AppDataState>(() => createInitialMockState());
  const [activeMenu, setActiveMenu] = useState<MenuKey>('inbox');
  const [selectedConvId, setSelectedConvId] = useState<string>('conv-1');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [workerUrl, setWorkerUrl] = useState<string>(DEFAULT_WORKER_URL);
  const [workerOnline, setWorkerOnline] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const syncWithWorker = useCallback(async (urlToUse: string) => {
    const remote = await tryBootstrapFromWorker(urlToUse);
    if (remote) {
      setState(remote);
      setWorkerOnline(true);
      if (remote.conversations[0]?.id) {
        setSelectedConvId((prev) =>
          remote.conversations.some((c) => c.id === prev) ? prev : remote.conversations[0].id
        );
      }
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

  const totalUnread = state.conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);

  // === HANDLERS ===
  async function handleSelectConversation(convId: string) {
    setSelectedConvId(convId);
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
        // fallback already applied locally
      }
    }
  }

  async function handleSendMessage(
    convId: string,
    payload: {
      text: string;
      isInternal: boolean;
      type?: 'text' | 'interactive' | 'template';
      interactive?: InteractiveTemplate;
      templateName?: string;
    }
  ) {
    const now = new Date().toISOString();
    const localMsg = {
      id: makeClientId('msg'),
      senderType: 'agent' as const,
      senderName: state.agents[0]?.name || 'Sidiq Rahman',
      type: payload.type || 'text',
      text: payload.text,
      interactive: payload.interactive,
      templateName: payload.templateName,
      status: 'sent' as const,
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

    if (workerOnline) {
      try {
        await workerRequest(workerUrl, `/api/conversations/${convId}/messages`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } catch {
        // already applied locally
      }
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
        return await workerRequest<{ suggestion: string; source: string; modelUsed: string }>(
          workerUrl,
          `/api/conversations/${convId}/ai-suggest`,
          { method: 'POST', body: '{}' },
          12000
        );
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
    const palette = ['#8D5A34', '#A66E43', '#C69763', '#6D4C41', '#3E2723'];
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
    showToast(`Pipeline "${created.name}" berhasil dibuat.`);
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
    showToast(`Lead "${created.title}" ditambahkan ke pipeline.`);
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
    showToast('Lead dihapus dari pipeline.');
  }

  async function handleCreateContact(payload: {
    name: string;
    phone: string;
    email: string;
    channelId: string;
    labelIds: string[];
    notes: string;
  }) {
    const ch = state.channels.find((c) => c.id === payload.channelId) || state.channels[0];
    const now = new Date().toISOString();
    let created = {
      id: makeClientId('cnt'),
      ...payload,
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
        created = res.contact;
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
        setState((prev) => ({ ...prev, contacts: [...res.contacts, ...prev.contacts] }));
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
    showToast(`Kampanye "${created.title}" tersimpan (${created.status}).`);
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
    showToast(dryRun ? 'Simulasi kampanye selesai dijalankan.' : 'Kampanye dijalankan.');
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
    showToast('Kampanye dihapus.');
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
    showToast('Pengaturan Balasan Otomatis (WIB) disimpan.');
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
      showToast('Otomasi pesan diperbarui.');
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
    showToast('Otomasi pesan baru dibuat.');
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
    showToast('Otomasi pesan dihapus.');
  }

  async function handleSaveChatbot(item: Omit<ChatbotFlow, 'id'>, id?: string) {
    if (id) {
      setState((prev) => ({
        ...prev,
        chatbots: prev.chatbots.map((b) => (b.id === id ? { ...item, id } : b)),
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
    let created: ChatbotFlow = { ...item, id: makeClientId('bot') };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ chatbot: ChatbotFlow }>(
          workerUrl,
          '/api/automations/chatbots',
          { method: 'POST', body: JSON.stringify(item) }
        );
        created = res.chatbot;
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
    if (id) {
      setState((prev) => ({
        ...prev,
        quickReplies: prev.quickReplies.map((q) => (q.id === id ? { ...payload, id } : q)),
      }));
      if (workerOnline) {
        try {
          await workerRequest(workerUrl, `/api/templates/quick-replies/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          });
        } catch {
          // ignore
        }
      }
      showToast('Balasan cepat diperbarui.');
      return;
    }
    let created = { ...payload, id: makeClientId('qr') };
    if (workerOnline) {
      try {
        const res = await workerRequest<{ quickReply: typeof created }>(
          workerUrl,
          '/api/templates/quick-replies',
          { method: 'POST', body: JSON.stringify(payload) }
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
        showToast('Memulai sesi WhatsApp Baileys — siapkan scan QR.');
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
    showToast('Mode Pratinjau: jalankan worker lokal untuk menghasilkan QR Baileys aktif.');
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
    patch: ChannelCredentialsMap[K]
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
        showToast('Kredensial saluran disimpan aman di secrets/channels.json.');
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
    showToast('Pengaturan AI Copilot Gemini disimpan.');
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

  const currentNav = NAV_ITEMS.find((n) => n.key === activeMenu) || NAV_ITEMS[0];

  return (
    <div className="flex min-h-dvh w-full max-w-full overflow-x-hidden bg-cream-50 text-cocoa-900">
      {/* DESKTOP SIDEBAR RAMPING ALA SOCIALCHAT */}
      <aside className="hidden lg:flex w-[76px] xl:w-[220px] shrink-0 flex-col bg-cocoa-800 text-cream-50 border-r border-cocoa-900/40">
        <div className="flex items-center gap-2.5 px-3.5 py-4 border-b border-white/10">
          <img
            src="/logo-urus-chat.svg"
            alt="Urus Chat"
            className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
          />
          <div className="hidden xl:block min-w-0">
            <div className="text-sm font-bold tracking-tight text-cream-50 truncate">Urus Chat</div>
            <div className="text-[10px] text-sand-300 truncate">Omnichannel CRM</div>
          </div>
        </div>

        <nav className="flex-1 p-2 space-y-1 overflow-y-auto" aria-label="Navigasi Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveMenu(item.key)}
                title={item.label}
                className={`relative flex w-full items-center justify-center xl:justify-start gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-caramel-500 text-white shadow-sm'
                    : 'text-cream-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden xl:inline truncate">{item.label}</span>
                {item.key === 'inbox' && totalUnread > 0 && (
                  <span className="xl:ml-auto rounded-full bg-gold-400 px-1.5 py-0.5 text-[10px] font-bold text-cocoa-900">
                    {totalUnread}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 text-[10px] text-cream-200/80">
          <div className="flex items-center justify-center xl:justify-start gap-2">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                workerOnline ? 'bg-emerald-400' : 'bg-gold-400'
              }`}
            />
            <span className="hidden xl:inline truncate">
              {workerOnline ? 'Worker 3894 Aktif' : 'Pratinjau Lokal'}
            </span>
          </div>
        </div>
      </aside>

      {/* MOBILE DRAWER (< lg) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-cocoa-900/50"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex w-64 max-w-[82vw] flex-col bg-cocoa-800 text-cream-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <img src="/logo-urus-chat.svg" alt="Urus Chat" className="h-8 w-8 rounded-lg" />
                <div>
                  <div className="text-sm font-bold">Urus Chat</div>
                  <div className="text-[10px] text-sand-300">Omnichannel CRM</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1 text-cream-200 hover:bg-white/10"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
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
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                      active
                        ? 'bg-caramel-500 text-white'
                        : 'text-cream-100 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                    {item.key === 'inbox' && totalUnread > 0 && (
                      <span className="ml-auto rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-bold text-cocoa-900">
                        {totalUnread}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/10 px-4 py-3 text-xs text-cream-200">
              {workerOnline ? '● Terhubung Worker 3894' : '● Mode Pratinjau Lokal'}
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT COLUMN */}
      <div className="flex min-w-0 flex-1 flex-col max-w-full overflow-x-hidden">
        {/* Mobile Top Header (< lg) */}
        <header className="flex lg:hidden h-14 shrink-0 items-center justify-between gap-2 border-b border-cream-200 bg-cocoa-800 px-3 text-cream-50">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-1.5 text-cream-50 hover:bg-white/10"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img src="/logo-urus-chat.svg" alt="Urus Chat" className="h-7 w-7 shrink-0 rounded-lg" />
            <span className="truncate text-sm font-bold">{currentNav.label}</span>
          </div>
          <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-cream-100">
            {workerOnline ? 'Live' : 'Pratinjau'}
          </span>
        </header>

        {/* Active Module Viewport */}
        <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden pb-16 lg:pb-0">
          {activeMenu === 'inbox' && (
            <InboxModule
              state={state}
              onConfirm={setConfirmReq}
              selectedConvId={selectedConvId}
              onSelectConversation={(id) => void handleSelectConversation(id)}
              onSendMessage={handleSendMessage}
              onUpdateConversation={handleUpdateConversation}
              onSimulateIncoming={handleSimulateIncoming}
              onAiSuggest={handleAiSuggest}
              onUpdateContact={handleUpdateContact}
              onCreateLead={handleCreateLead}
              onUpdateLead={handleUpdateLead}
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
            />
          )}

          {activeMenu === 'automations' && (
            <AutomationsModule
              state={state}
              onConfirm={setConfirmReq}
              onSaveAutoResponse={handleSaveAutoResponse}
              onSaveChatAutomation={handleSaveChatAutomation}
              onDeleteChatAutomation={handleDeleteChatAutomation}
              onSaveChatbot={handleSaveChatbot}
              onDeleteChatbot={handleDeleteChatbot}
            />
          )}

          {activeMenu === 'templates' && (
            <TemplatesModule
              state={state}
              onConfirm={setConfirmReq}
              onSaveQuickReply={handleSaveQuickReply}
              onDeleteQuickReply={handleDeleteQuickReply}
              onCreateWaTemplate={handleCreateWaTemplate}
              onDeleteWaTemplate={handleDeleteWaTemplate}
              onCreateInteractive={handleCreateInteractive}
              onDeleteInteractive={handleDeleteInteractive}
            />
          )}

          {activeMenu === 'channels' && (
            <ChannelsModule
              state={state}
              workerUrl={workerUrl}
              workerOnline={workerOnline}
              onConfirm={setConfirmReq}
              onUpdateWorkerUrl={handleUpdateWorkerUrl}
              onAddWaSession={handleAddWaSession}
              onConnectWaSession={handleConnectWaSession}
              onDisconnectWaSession={handleDisconnectWaSession}
              onDeleteWaSession={handleDeleteWaSession}
              onSaveChannelCredentials={handleSaveChannelCredentials}
              onSaveAiSettings={handleSaveAiSettings}
            />
          )}

          {activeMenu === 'reports' && <ReportsModule state={state} />}
        </main>

        {/* Mobile Bottom Quick Nav (< lg) */}
        <nav
          className="fixed bottom-0 left-0 right-0 z-30 flex lg:hidden h-14 items-center justify-around border-t border-cream-200 bg-white px-1"
          aria-label="Navigasi Cepat HP"
        >
          {[
            { key: 'inbox' as MenuKey, label: 'Inbox', icon: Inbox },
            { key: 'pipeline' as MenuKey, label: 'Pipeline', icon: KanbanSquare },
            { key: 'contacts' as MenuKey, label: 'Kontak', icon: Users },
            { key: 'campaigns' as MenuKey, label: 'Kampanye', icon: Megaphone },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveMenu(item.key)}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold ${
                  active ? 'text-caramel-600' : 'text-cocoa-600'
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
            className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-cocoa-600"
          >
            <Menu className="h-4 w-4" />
            <span>Lainnya</span>
          </button>
        </nav>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-16 lg:bottom-5 right-4 z-40 max-w-xs rounded-xl border border-sand-300 bg-cocoa-800 px-4 py-2.5 text-xs font-medium text-cream-50 shadow-lg">
          {toast}
        </div>
      )}

      {/* ConfirmModal Terpusat */}
      <ConfirmModal request={confirmReq} onClose={() => setConfirmReq(null)} />
    </div>
  );
}
