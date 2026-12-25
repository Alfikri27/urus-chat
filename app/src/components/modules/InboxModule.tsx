'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  FileText,
  Image as ImageIcon,
  Info,
  ListChecks,
  Mic,
  Plus,
  Search,
  Send,
  Sparkles,
  StickyNote,
  Tag,
  TrendingUp,
  UserCheck,
  Zap,
  MessageSquarePlus,
  LayoutTemplate,
} from 'lucide-react';
import type {
  AppDataState,
  ConfirmRequest,
  ConversationStatus,
  InteractiveTemplate,
  LeadStatus,
  WaTemplate,
} from '@/lib/types';
import {
  channelBadgeMeta,
  filterConversations,
  formatRupiah,
  formatWibTime,
  getInitials,
} from '@/lib/mock-data';

interface InboxModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onSelectConversation: (convId: string) => void;
  selectedConvId: string;
  onSendMessage: (
    convId: string,
    payload: {
      text: string;
      isInternal: boolean;
      type?: 'text' | 'interactive' | 'template';
      interactive?: InteractiveTemplate;
      templateName?: string;
    }
  ) => Promise<void>;
  onUpdateConversation: (
    convId: string,
    patch: { assignedAgentId?: string | null; status?: ConversationStatus; labelIds?: string[] }
  ) => Promise<void>;
  onSimulateIncoming: (convId: string, text?: string) => Promise<void>;
  onAiSuggest: (convId: string) => Promise<{ suggestion: string; source: string; modelUsed: string }>;
  onUpdateContact: (
    contactId: string,
    patch: { name?: string; phone?: string; email?: string; notes?: string; labelIds?: string[] }
  ) => Promise<void>;
  onCreateLead: (payload: {
    pipelineId: string;
    stageId: string;
    contactId: string;
    conversationId: string;
    title: string;
    value: number;
  }) => Promise<void>;
  onUpdateLead: (
    leadId: string,
    patch: { stageId?: string; status?: LeadStatus }
  ) => Promise<void>;
}

const TABS: Array<{ key: 'all' | 'waiting' | 'assigned' | 'unread' | 'resolved'; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'waiting', label: 'Ruang Tunggu' },
  { key: 'assigned', label: 'Ditugaskan' },
  { key: 'unread', label: 'Belum Dibaca' },
  { key: 'resolved', label: 'Selesai' },
];

export function InboxModule({
  state,
  onConfirm,
  onSelectConversation,
  selectedConvId,
  onSendMessage,
  onUpdateConversation,
  onSimulateIncoming,
  onAiSuggest,
  onUpdateContact,
  onCreateLead,
  onUpdateLead,
}: InboxModuleProps) {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'waiting' | 'assigned' | 'unread' | 'resolved'>('all');
  const [channelFilter, setChannelFilter] = useState('');
  const [labelFilter, setLabelFilter] = useState('');
  const [agentFilter, setAgentFilter] = useState('');

  // Responsive mobile view: 'list' | 'chat' | 'detail'
  const [mobilePanel, setMobilePanel] = useState<'list' | 'chat' | 'detail'>('list');

  // Composer state
  const [composerText, setComposerText] = useState('');
  const [composerMode, setComposerMode] = useState<'reply' | 'internal'>('reply');
  const [pickerOpen, setPickerOpen] = useState<'none' | 'quick' | 'interactive' | 'template'>('none');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiBadge, setAiBadge] = useState<string | null>(null);

  // Contact profile edit state
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Add to pipeline quick form
  const [showAddLead, setShowAddLead] = useState(false);
  const [leadPipelineId, setLeadPipelineId] = useState(state.pipelines[0]?.id || '');
  const [leadTitle, setLeadTitle] = useState('');
  const [leadValue, setLeadValue] = useState('1500000');

  const filteredConversations = useMemo(
    () =>
      filterConversations(state.conversations, state.contacts, {
        q: search,
        tab,
        channelId: channelFilter,
        labelId: labelFilter,
        agentId: agentFilter,
      }),
    [state.conversations, state.contacts, search, tab, channelFilter, labelFilter, agentFilter]
  );

  const activeConv =
    state.conversations.find((c) => c.id === selectedConvId) || filteredConversations[0] || null;
  const activeContact = activeConv
    ? state.contacts.find((c) => c.id === activeConv.contactId) || null
    : null;
  const activeLead = activeConv
    ? state.leads.find(
        (l) => l.conversationId === activeConv.id || l.contactId === activeConv.contactId
      ) || null
    : null;
  const activeLeadPipeline = activeLead
    ? state.pipelines.find((p) => p.id === activeLead.pipelineId) || null
    : null;

  function openContactEdit() {
    if (!activeContact) return;
    setEditingContactId(activeContact.id);
    setEditName(activeContact.name);
    setEditPhone(activeContact.phone);
    setEditEmail(activeContact.email);
    setEditNotes(activeContact.notes);
  }

  function handleSaveContactProfile() {
    if (!activeContact) return;
    onConfirm({
      title: 'Simpan Perubahan Profil Kontak',
      message: `Simpan perubahan data kontak "${editName || activeContact.name}" beserta catatan pelanggan?`,
      confirmLabel: 'Simpan Profil',
      onConfirm: async () => {
        await onUpdateContact(activeContact.id, {
          name: editName,
          phone: editPhone,
          email: editEmail,
          notes: editNotes,
        });
        setEditingContactId(null);
      },
    });
  }

  async function handleSend() {
    if (!activeConv || !composerText.trim()) return;
    const text = composerText.trim();
    setComposerText('');
    setAiBadge(null);
    setPickerOpen('none');
    await onSendMessage(activeConv.id, {
      text,
      isInternal: composerMode === 'internal',
      type: 'text',
    });
  }

  async function handleSendInteractive(tpl: InteractiveTemplate) {
    if (!activeConv) return;
    setPickerOpen('none');
    await onSendMessage(activeConv.id, {
      text: tpl.body,
      isInternal: false,
      type: 'interactive',
      interactive: tpl,
    });
  }

  async function handleSendWaTemplate(tpl: WaTemplate) {
    if (!activeConv) return;
    setPickerOpen('none');
    const preview = [tpl.header, tpl.body, tpl.footer].filter(Boolean).join('\n');
    await onSendMessage(activeConv.id, {
      text: preview,
      isInternal: false,
      type: 'template',
      templateName: tpl.name,
    });
  }

  async function handleRequestAi() {
    if (!activeConv || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await onAiSuggest(activeConv.id);
      setComposerMode('reply');
      setComposerText(res.suggestion);
      setAiBadge(res.source === 'gemini' ? `Gemini (${res.modelUsed})` : 'Saran AI Lokal');
    } finally {
      setAiLoading(false);
    }
  }

  function handleToggleContactLabel(labelId: string) {
    if (!activeConv || !activeContact) return;
    const exists = activeConv.labelIds.includes(labelId);
    const next = exists
      ? activeConv.labelIds.filter((id) => id !== labelId)
      : [...activeConv.labelIds, labelId];
    void onUpdateConversation(activeConv.id, { labelIds: next });
  }

  function handleQuickAddLead() {
    if (!activeConv || !activeContact) return;
    const pipe = state.pipelines.find((p) => p.id === leadPipelineId) || state.pipelines[0];
    if (!pipe) return;
    const title = leadTitle.trim() || `Prospek ${activeContact.name}`;
    const value = Math.max(0, Number(leadValue) || 0);
    onConfirm({
      title: 'Tambah ke Pipeline CRM',
      message: `Tambahkan "${title}" (${formatRupiah(value)}) ke pipeline "${pipe.name}" stage "${pipe.stages[0]?.name}"?`,
      confirmLabel: 'Tambahkan Lead',
      onConfirm: async () => {
        await onCreateLead({
          pipelineId: pipe.id,
          stageId: pipe.stages[0]?.id || '',
          contactId: activeContact.id,
          conversationId: activeConv.id,
          title,
          value,
        });
        setShowAddLead(false);
        setLeadTitle('');
      },
    });
  }

  return (
    <div className="flex h-[calc(100dvh-64px)] lg:h-dvh w-full max-w-full overflow-hidden bg-cream-50">
      {/* KOLOM 1: DAFTAR PERCAKAPAN */}
      <section
        className={`${
          mobilePanel === 'list' ? 'flex' : 'hidden'
        } lg:flex w-full lg:w-[320px] xl:w-[340px] shrink-0 flex-col border-r border-cream-200 bg-white`}
      >
        <div className="border-b border-cream-200 p-3 space-y-2.5 bg-cream-50/70">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-bold text-cocoa-900">Kotak Masuk</h1>
              <p className="text-[11px] text-cocoa-600">
                {filteredConversations.length} percakapan aktif
              </p>
            </div>
            <span className="rounded-full bg-cream-200 px-2.5 py-0.5 text-[11px] font-semibold text-cocoa-800">
              {state.conversations.filter((c) => c.waitingRoom).length} Ruang Tunggu
            </span>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-600" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, nomor, isi pesan..."
              className="w-full rounded-xl border border-cream-200 bg-white py-2 pl-9 pr-3 text-xs text-cocoa-900 placeholder:text-cocoa-600/70 focus:border-caramel-500 focus:outline-none"
            />
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-1">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-cocoa-800 text-cream-50 shadow-xs'
                      : 'bg-cream-100 text-cocoa-700 hover:bg-cream-200'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Dropdown filters */}
          <div className="grid grid-cols-3 gap-1.5">
            <select
              aria-label="Filter saluran"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-cream-200 bg-white px-2 py-1.5 text-[11px] text-cocoa-800 focus:border-caramel-500 focus:outline-none"
            >
              <option value="">Saluran</option>
              {state.channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter label"
              value={labelFilter}
              onChange={(e) => setLabelFilter(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-cream-200 bg-white px-2 py-1.5 text-[11px] text-cocoa-800 focus:border-caramel-500 focus:outline-none"
            >
              <option value="">Label</option>
              {state.labels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter agen"
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-cream-200 bg-white px-2 py-1.5 text-[11px] text-cocoa-800 focus:border-caramel-500 focus:outline-none"
            >
              <option value="">Agen</option>
              {state.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto divide-y divide-cream-100">
          {filteredConversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-cocoa-600">
              Tidak ada percakapan yang cocok dengan filter saat ini.
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const contact = state.contacts.find((c) => c.id === conv.contactId);
              const agent = state.agents.find((a) => a.id === conv.assignedAgentId);
              const chMeta = channelBadgeMeta(conv.channelType);
              const lastVisible = [...conv.messages].reverse().find((m) => !m.isInternal);
              const isSelected = activeConv?.id === conv.id;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    onSelectConversation(conv.id);
                    setEditingContactId(null);
                    setMobilePanel('chat');
                  }}
                  className={`w-full text-left p-3 transition-colors hover:bg-cream-100/70 ${
                    isSelected ? 'bg-cream-100 border-l-4 border-l-caramel-500' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cocoa-800 text-xs font-bold text-cream-50">
                      {getInitials(contact?.name || 'Pelanggan')}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                          conv.status === 'resolved'
                            ? 'bg-emerald-500'
                            : conv.status === 'pending'
                            ? 'bg-amber-500'
                            : 'bg-caramel-500'
                        }`}
                        title={`Status: ${conv.status}`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-sm font-semibold text-cocoa-900">
                          {contact?.name || 'Pelanggan'}
                        </span>
                        <span className="shrink-0 text-[10px] text-cocoa-600">
                          {formatWibTime(conv.lastMessageAt)}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`inline-flex shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${chMeta.bg} ${chMeta.text}`}
                        >
                          {chMeta.short}
                        </span>
                        <p className="truncate text-xs text-cocoa-600">
                          {lastVisible?.text || 'Belum ada pesan'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-caramel-500 px-1.5 text-[10px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {conv.labelIds.slice(0, 2).map((lid) => {
                          const lbl = state.labels.find((l) => l.id === lid);
                          if (!lbl) return null;
                          return (
                            <span
                              key={lid}
                              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-white"
                              style={{ backgroundColor: lbl.color }}
                            >
                              {lbl.name}
                            </span>
                          );
                        })}
                        <span className="ml-auto text-[10px] text-cocoa-600 truncate max-w-[110px]">
                          {agent ? agent.name.split(' ')[0] : 'Ruang Tunggu'}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* KOLOM 2: RUANG CHAT TENGAH */}
      <section
        className={`${
          mobilePanel === 'chat' ? 'flex' : 'hidden'
        } lg:flex min-w-0 flex-1 flex-col bg-cream-50`}
      >
        {!activeConv || !activeContact ? (
          <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-cocoa-600">
            Pilih percakapan di daftar kiri untuk mulai membalas pelanggan.
          </div>
        ) : (
          <>
            {/* Header Chat */}
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-200 bg-white px-3 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobilePanel('list')}
                  className="lg:hidden rounded-lg p-1.5 text-cocoa-800 hover:bg-cream-100"
                  aria-label="Kembali ke daftar percakapan"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cocoa-800 text-xs font-bold text-cream-50">
                  {getInitials(activeContact.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-sm font-bold text-cocoa-900">
                      {activeContact.name}
                    </h2>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        channelBadgeMeta(activeConv.channelType).bg
                      } ${channelBadgeMeta(activeConv.channelType).text}`}
                    >
                      {channelBadgeMeta(activeConv.channelType).label}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-cocoa-600">{activeContact.phone}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Assign agen"
                  value={activeConv.assignedAgentId || ''}
                  onChange={(e) =>
                    void onUpdateConversation(activeConv.id, {
                      assignedAgentId: e.target.value || null,
                    })
                  }
                  className="rounded-lg border border-cream-200 bg-cream-50 px-2 py-1.5 text-xs text-cocoa-900 focus:border-caramel-500 focus:outline-none"
                >
                  <option value="">Ruang Tunggu</option>
                  {state.agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Status percakapan"
                  value={activeConv.status}
                  onChange={(e) =>
                    void onUpdateConversation(activeConv.id, {
                      status: e.target.value as ConversationStatus,
                    })
                  }
                  className="rounded-lg border border-cream-200 bg-cream-50 px-2 py-1.5 text-xs font-medium text-cocoa-900 focus:border-caramel-500 focus:outline-none"
                >
                  <option value="open">Open</option>
                  <option value="pending">Pending</option>
                  <option value="resolved">Resolved</option>
                </select>

                <button
                  type="button"
                  onClick={() => void onSimulateIncoming(activeConv.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sand-300 bg-cream-100 px-2.5 py-1.5 text-xs font-medium text-cocoa-800 hover:bg-cream-200 transition-colors"
                  title="Uji simulasi pesan pelanggan masuk & pemicu otomasi"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Simulasi Masuk</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMobilePanel('detail')}
                  className="xl:hidden inline-flex items-center gap-1 rounded-lg bg-cocoa-800 px-2.5 py-1.5 text-xs font-medium text-cream-50 hover:bg-cocoa-900"
                >
                  <Info className="h-3.5 w-3.5" />
                  Detail
                </button>
              </div>
            </header>

            {/* Daftar Pesan */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-3">
              {activeConv.messages.map((msg) => {
                if (msg.isInternal) {
                  return (
                    <div
                      key={msg.id}
                      className="mx-auto max-w-xl rounded-xl border border-amber-300/80 bg-amber-50/90 px-3.5 py-2.5 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-900">
                        <span className="inline-flex items-center gap-1">
                          <StickyNote className="h-3.5 w-3.5" />
                          Catatan Internal · {msg.senderName}
                        </span>
                        <span className="font-normal text-amber-800/80">
                          {formatWibTime(msg.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-amber-950 whitespace-pre-wrap">{msg.text}</p>
                    </div>
                  );
                }

                const isAgent = msg.senderType === 'agent';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isAgent ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                        isAgent
                          ? 'bg-cocoa-800 text-cream-50 rounded-br-sm'
                          : 'bg-white border border-cream-200 text-cocoa-900 rounded-bl-sm'
                      }`}
                    >
                      <div
                        className={`mb-1 text-[10px] font-semibold ${
                          isAgent ? 'text-sand-300' : 'text-caramel-600'
                        }`}
                      >
                        {msg.senderName}
                        {msg.templateName ? ` · Template: ${msg.templateName}` : ''}
                      </div>

                      {/* Media */}
                      {msg.media && (
                        <div
                          className={`mb-2 rounded-xl p-2 text-xs ${
                            isAgent ? 'bg-cocoa-900/50' : 'bg-cream-100'
                          }`}
                        >
                          {msg.media.kind === 'image' ? (
                            <div className="space-y-1.5">
                              <img
                                src={msg.media.url}
                                alt={msg.media.filename}
                                className="h-28 w-28 rounded-lg object-contain bg-white p-2 border border-cream-200"
                              />
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{msg.media.filename}</span>
                                <span className="opacity-70">({msg.media.sizeLabel})</span>
                              </div>
                            </div>
                          ) : msg.media.kind === 'audio' ? (
                            <div className="flex items-center gap-2">
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-caramel-500 text-white">
                                <Mic className="h-3.5 w-3.5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate font-medium">{msg.media.filename}</div>
                                <div className="text-[10px] opacity-75">
                                  Pesan Suara · {msg.media.sizeLabel}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 shrink-0 text-caramel-500" />
                              <div className="min-w-0">
                                <div className="truncate font-medium">{msg.media.filename}</div>
                                <div className="text-[10px] opacity-75">
                                  Dokumen · {msg.media.sizeLabel}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Text */}
                      {msg.text && (
                        <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}

                      {/* Interactive payload */}
                      {msg.interactive && (
                        <div className="mt-2 rounded-xl border border-sand-300/60 bg-cream-50 p-2.5 text-cocoa-900 space-y-2">
                          {msg.interactive.title && (
                            <div className="text-xs font-bold text-cocoa-900">
                              {msg.interactive.title}
                            </div>
                          )}
                          <p className="text-[11px] text-cocoa-700">{msg.interactive.body}</p>
                          {msg.interactive.kind === 'button' && msg.interactive.buttons && (
                            <div className="space-y-1 pt-1">
                              {msg.interactive.buttons.map((b) => (
                                <div
                                  key={b.id}
                                  className="rounded-lg border border-caramel-500/40 bg-white px-2.5 py-1.5 text-center text-[11px] font-semibold text-caramel-600"
                                >
                                  {b.label}
                                </div>
                              ))}
                            </div>
                          )}
                          {msg.interactive.kind === 'list' && msg.interactive.sections && (
                            <div className="space-y-1.5 pt-1">
                              {msg.interactive.sections.map((sec, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-lg border border-cream-200 bg-white p-2 space-y-1"
                                >
                                  <div className="text-[10px] font-bold uppercase tracking-wide text-caramel-600">
                                    {sec.title}
                                  </div>
                                  {sec.rows.map((r) => (
                                    <div key={r.id} className="border-t border-cream-100 pt-1">
                                      <div className="text-[11px] font-semibold text-cocoa-900">
                                        {r.title}
                                      </div>
                                      <div className="text-[10px] text-cocoa-600">
                                        {r.description}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ))}
                            </div>
                          )}
                          {msg.interactive.footer && (
                            <div className="text-[10px] text-cocoa-600">
                              {msg.interactive.footer}
                            </div>
                          )}
                        </div>
                      )}

                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isAgent ? 'text-cream-200/80' : 'text-cocoa-600/80'
                        }`}
                      >
                        <span>{formatWibTime(msg.createdAt)}</span>
                        {isAgent &&
                          (msg.status === 'read' ? (
                            <CheckCheck className="h-3.5 w-3.5 text-gold-400" />
                          ) : msg.status === 'delivered' ? (
                            <CheckCheck className="h-3.5 w-3.5" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Komposer Bawah */}
            <div className="border-t border-cream-200 bg-white p-3 space-y-2">
              {/* Popover Pickers */}
              {pickerOpen !== 'none' && (
                <div className="max-h-44 overflow-y-auto rounded-xl border border-cream-200 bg-cream-50 p-2 space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold text-cocoa-800">
                      {pickerOpen === 'quick'
                        ? 'Pilih Balasan Cepat (/alias)'
                        : pickerOpen === 'interactive'
                        ? 'Kirim Pesan Interaktif'
                        : 'Kirim Template WhatsApp'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerOpen('none')}
                      className="text-[11px] text-caramel-600 hover:underline"
                    >
                      Tutup
                    </button>
                  </div>

                  {pickerOpen === 'quick' &&
                    state.quickReplies.map((qr) => (
                      <button
                        key={qr.id}
                        type="button"
                        onClick={() => {
                          setComposerText(qr.text);
                          setPickerOpen('none');
                        }}
                        className="w-full rounded-lg border border-cream-200 bg-white p-2 text-left hover:border-caramel-500 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-cream-200 px-1.5 py-0.5 text-[10px] font-bold text-cocoa-800">
                            {qr.alias}
                          </span>
                          <span className="text-xs font-semibold text-cocoa-900">{qr.title}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-cocoa-600">{qr.text}</p>
                      </button>
                    ))}

                  {pickerOpen === 'interactive' &&
                    state.interactiveMessages.map((im) => (
                      <button
                        key={im.id}
                        type="button"
                        onClick={() => void handleSendInteractive(im)}
                        className="w-full rounded-lg border border-cream-200 bg-white p-2 text-left hover:border-caramel-500 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-cocoa-900">{im.name}</span>
                          <span className="rounded bg-cream-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-cocoa-800">
                            {im.kind}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-cocoa-600">{im.body}</p>
                      </button>
                    ))}

                  {pickerOpen === 'template' &&
                    state.waTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => void handleSendWaTemplate(tpl)}
                        className="w-full rounded-lg border border-cream-200 bg-white p-2 text-left hover:border-caramel-500 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-cocoa-900">{tpl.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              tpl.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : tpl.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {tpl.status}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-cocoa-600">{tpl.body}</p>
                      </button>
                    ))}
                </div>
              )}

              {/* Mode toggle & toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="inline-flex rounded-lg bg-cream-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setComposerMode('reply')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      composerMode === 'reply'
                        ? 'bg-cocoa-800 text-cream-50'
                        : 'text-cocoa-700 hover:text-cocoa-900'
                    }`}
                  >
                    Balas Pelanggan
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('internal')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      composerMode === 'internal'
                        ? 'bg-amber-500 text-white'
                        : 'text-cocoa-700 hover:text-cocoa-900'
                    }`}
                  >
                    Catatan Internal
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(pickerOpen === 'quick' ? 'none' : 'quick')}
                    className="inline-flex items-center gap-1 rounded-lg border border-cream-200 bg-cream-50 px-2 py-1 text-[11px] font-medium text-cocoa-800 hover:bg-cream-100"
                  >
                    <Zap className="h-3.5 w-3.5 text-caramel-500" />
                    Cepat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPickerOpen(pickerOpen === 'interactive' ? 'none' : 'interactive')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-cream-200 bg-cream-50 px-2 py-1 text-[11px] font-medium text-cocoa-800 hover:bg-cream-100"
                  >
                    <ListChecks className="h-3.5 w-3.5 text-caramel-500" />
                    Interaktif
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(pickerOpen === 'template' ? 'none' : 'template')}
                    className="inline-flex items-center gap-1 rounded-lg border border-cream-200 bg-cream-50 px-2 py-1 text-[11px] font-medium text-cocoa-800 hover:bg-cream-100"
                  >
                    <LayoutTemplate className="h-3.5 w-3.5 text-caramel-500" />
                    Template WA
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleRequestAi()}
                    className="inline-flex items-center gap-1 rounded-lg bg-caramel-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-caramel-600 disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiLoading ? 'Menyusun...' : 'Saran AI Gemini'}
                  </button>
                </div>
              </div>

              {aiBadge && (
                <div className="flex items-center justify-between rounded-lg bg-cream-100 px-2.5 py-1 text-[11px] text-cocoa-700">
                  <span>Draf dihasilkan oleh {aiBadge} — silakan sunting sebelum kirim.</span>
                  <button
                    type="button"
                    onClick={() => setAiBadge(null)}
                    className="text-caramel-600 hover:underline"
                  >
                    Tutup
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={
                    composerMode === 'internal'
                      ? 'Tulis catatan internal tim (tidak terlihat oleh pelanggan)...'
                      : 'Ketik balasan pelanggan atau klik Saran AI Gemini...'
                  }
                  className={`flex-1 resize-none rounded-xl border px-3 py-2 text-xs sm:text-sm focus:outline-none ${
                    composerMode === 'internal'
                      ? 'border-amber-300 bg-amber-50/70 text-amber-950 focus:border-amber-500'
                      : 'border-cream-200 bg-cream-50 text-cocoa-900 focus:border-caramel-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!composerText.trim()}
                  className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-xs transition-colors disabled:opacity-40 ${
                    composerMode === 'internal'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-cocoa-800 hover:bg-cocoa-900'
                  }`}
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Kirim</span>
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* KOLOM 3: PANEL DETAIL KONTAK & CRM KANAN */}
      <aside
        className={`${
          mobilePanel === 'detail' ? 'flex' : 'hidden'
        } xl:flex w-full xl:w-[310px] shrink-0 flex-col border-l border-cream-200 bg-white overflow-y-auto`}
      >
        {!activeConv || !activeContact ? (
          <div className="p-5 text-xs text-cocoa-600">Detail kontak tampil di sini.</div>
        ) : (
          <div className="p-4 space-y-5">
            {/* Mobile back header */}
            <div className="flex items-center justify-between xl:hidden border-b border-cream-200 pb-2">
              <button
                type="button"
                onClick={() => setMobilePanel('chat')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-cocoa-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Kembali ke Chat
              </button>
              <span className="text-xs font-bold text-cocoa-900">Detail CRM</span>
            </div>

            {/* Profil Kontak */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cocoa-600">
                  Profil Kontak
                </h3>
                {editingContactId === activeContact.id ? (
                  <button
                    type="button"
                    onClick={() => setEditingContactId(null)}
                    className="text-xs text-cocoa-600 hover:underline"
                  >
                    Batal
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={openContactEdit}
                    className="text-xs font-semibold text-caramel-600 hover:underline"
                  >
                    Edit Profil
                  </button>
                )}
              </div>

              {editingContactId === activeContact.id ? (
                <div className="space-y-2 rounded-xl border border-cream-200 bg-cream-50 p-3">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Nama kontak"
                    className="w-full rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="Nomor telepon"
                    className="w-full rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Catatan pelanggan..."
                    className="w-full rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSaveContactProfile}
                    className="w-full rounded-lg bg-cocoa-800 py-1.5 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-cream-200 bg-cream-50/70 p-3 space-y-1.5 text-xs">
                  <div className="font-bold text-sm text-cocoa-900">{activeContact.name}</div>
                  <div className="text-cocoa-700">{activeContact.phone || '-'}</div>
                  <div className="text-cocoa-700 break-all">{activeContact.email || '-'}</div>
                  <div className="pt-1 text-[11px] text-cocoa-600">
                    Saluran: <strong className="text-cocoa-900">{channelBadgeMeta(activeContact.channelType).label}</strong>
                  </div>
                  <div className="border-t border-cream-200 pt-2 text-[11px] text-cocoa-700 leading-relaxed">
                    {activeContact.notes || 'Belum ada catatan pelanggan.'}
                  </div>
                </div>
              )}
            </div>

            {/* Label Kontak */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cocoa-600">
                <Tag className="h-3.5 w-3.5" />
                Label Kontak
              </div>
              <div className="flex flex-wrap gap-1.5">
                {state.labels.map((lbl) => {
                  const selected = activeConv.labelIds.includes(lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => handleToggleContactLabel(lbl.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        selected
                          ? 'text-white shadow-xs'
                          : 'border border-cream-200 bg-cream-50 text-cocoa-700 hover:bg-cream-100'
                      }`}
                      style={selected ? { backgroundColor: lbl.color } : undefined}
                    >
                      {selected ? '✓ ' : '+ '}
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pipeline Lead */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cocoa-600">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Pipeline Lead
                </div>
                {!activeLead && (
                  <button
                    type="button"
                    onClick={() => setShowAddLead((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-600 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                )}
              </div>

              {activeLead && activeLeadPipeline ? (
                <div className="rounded-xl border border-cream-200 bg-cream-50 p-3 space-y-2.5">
                  <div>
                    <div className="text-[11px] font-medium text-caramel-600">
                      {activeLeadPipeline.name}
                    </div>
                    <div className="text-xs font-bold text-cocoa-900 mt-0.5">
                      {activeLead.title}
                    </div>
                    <div className="mt-1 text-sm font-bold text-cocoa-800">
                      {formatRupiah(activeLead.value)}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-cocoa-600 mb-1">
                      Pindah Stage
                    </label>
                    <select
                      value={activeLead.stageId}
                      onChange={(e) =>
                        void onUpdateLead(activeLead.id, { stageId: e.target.value })
                      }
                      className="w-full rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs text-cocoa-900"
                    >
                      {activeLeadPipeline.stages.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(['open', 'won', 'lost'] as LeadStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => void onUpdateLead(activeLead.id, { status: st })}
                        className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                          activeLead.status === st
                            ? st === 'won'
                              ? 'bg-emerald-700 text-white'
                              : st === 'lost'
                              ? 'bg-red-700 text-white'
                              : 'bg-cocoa-800 text-white'
                            : 'border border-cream-200 bg-white text-cocoa-700 hover:bg-cream-100'
                        }`}
                      >
                        {st === 'won' ? 'Menang' : st === 'lost' ? 'Kalah' : 'Terbuka'}
                      </button>
                    ))}
                  </div>
                </div>
              ) : showAddLead ? (
                <div className="rounded-xl border border-cream-200 bg-cream-50 p-3 space-y-2">
                  <select
                    value={leadPipelineId}
                    onChange={(e) => setLeadPipelineId(e.target.value)}
                    className="w-full rounded-lg border border-cream-200 bg-white px-2 py-1.5 text-xs"
                  >
                    {state.pipelines.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={leadTitle}
                    onChange={(e) => setLeadTitle(e.target.value)}
                    placeholder={`Prospek ${activeContact.name}`}
                    className="w-full rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={leadValue}
                    onChange={(e) => setLeadValue(e.target.value)}
                    placeholder="Nilai Deal (Rp)"
                    className="w-full rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAddLead(false)}
                      className="flex-1 rounded-lg border border-cream-200 bg-white py-1.5 text-xs text-cocoa-700"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickAddLead}
                      className="flex-1 rounded-lg bg-cocoa-800 py-1.5 text-xs font-semibold text-white"
                    >
                      Simpan Lead
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-sand-300 bg-cream-50/60 p-3 text-center space-y-2">
                  <p className="text-[11px] text-cocoa-600">
                    Kontak ini belum terhubung ke pipeline penjualan.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddLead(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-cocoa-800 px-3 py-1.5 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah ke Pipeline
                  </button>
                </div>
              )}
            </div>

            {/* Info Agen Penanggung Jawab */}
            <div className="rounded-xl border border-cream-200 bg-cream-50/70 p-3 text-xs flex items-center gap-2.5">
              <UserCheck className="h-4 w-4 text-caramel-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-cocoa-600">Agen Penanggung Jawab</div>
                <div className="font-semibold text-cocoa-900 truncate">
                  {state.agents.find((a) => a.id === activeConv.assignedAgentId)?.name ||
                    'Belum ditugaskan (Ruang Tunggu)'}
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
