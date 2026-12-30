'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import { useStickToBottom } from '@/lib/use-stick-to-bottom';
import { ContactPhone } from '@/components/ContactPhone';
import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock,
  Download,
  FileText,
  Globe,
  Home,
  Instagram,
  Link2,
  Mail,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  PanelRight,
  Paperclip,
  Plus,
  RotateCw,
  Search,
  Send,
  Smile,
  Sparkles,
  StickyNote,
  Tag,
  UserPlus,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { deliveryState, type DeliveryState } from '@/lib/delivery';
import { GeminiUsageStrip } from '@/components/GeminiUsageStrip';
import type {
  AppDataState,
  ChannelType,
  ConfirmRequest,
  ConversationStatus,
  InteractiveTemplate,
  LeadStatus,
} from '@/lib/types';
import {
  channelBadgeMeta,
  filterConversations,
  formatRupiah,
  formatWibDateLong,
  formatWibDateSlash,
  formatWibHourMin,
  getInitials,
} from '@/lib/mock-data';

interface InboxModuleProps {
  state: AppDataState;
  workspaceName: string;
  workerUrl: string;
  selectedConvId: string | null;
  onConfirm: (req: ConfirmRequest) => void;
  onSelectConversation: (convId: string | null) => void;
  onSendMessage: (
    convId: string,
    payload: {
      text: string;
      isInternal: boolean;
      type?: 'text' | 'interactive' | 'template' | 'media';
      interactive?: InteractiveTemplate;
      templateName?: string;
    }
  ) => Promise<void>;
  onRetryMessage: (convId: string, messageId: string) => Promise<void>;
  onUpdateConversation: (
    convId: string,
    patch: { assignedAgentId?: string | null; status?: ConversationStatus; labelIds?: string[] }
  ) => Promise<void>;
  onSimulateIncoming: (convId: string, customText?: string) => Promise<void>;
  onAiSuggest: (
    convId: string
  ) => Promise<{ suggestion: string; source: string; modelUsed: string }>;
  onUpdateContact: (
    id: string,
    patch: {
      name?: string;
      phone?: string;
      email?: string;
      notes?: string;
      perusahaan?: string;
      jabatan?: string;
    }
  ) => Promise<void>;
  onCreateLead: (payload: {
    pipelineId: string;
    stageId: string;
    contactId: string;
    conversationId?: string | null;
    title: string;
    value: number;
    assignedAgentId?: string | null;
  }) => Promise<void>;
  onUpdateLead: (
    leadId: string,
    patch: { stageId?: string; status?: LeadStatus }
  ) => Promise<void>;
  onGoToIntegrations: () => void;
  onGoToAgents: () => void;
  waSessionFilter?: string;
}

const EMOJI_LIST = ['😊', '🙏', '👍', '🎉', '🔥', '✅', '📦', '☕', '💬', '⭐', '❤️', '🙌'];

const WELCOME_CHANNELS = [
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    desc: 'Nikmati integrasi instan, mudah dan cepat.',
    bg: 'bg-gradient-to-br from-[#22C55E] to-[#15803D]',
    icon: MessageCircle,
  },
  {
    key: 'whatsapp_api',
    name: 'WhatsApp Api',
    desc: 'Solusi terbaik untuk keamanan komunikasi.',
    bg: 'bg-gradient-to-br from-[#16A34A] to-[#14532D]',
    icon: MessageSquare,
  },
  {
    key: 'linkchat',
    name: 'Linkchat',
    desc: 'Solusi instan terhubung dengan pelanggan.',
    bg: 'bg-gradient-to-br from-[#F97316] to-[#C2410C]',
    icon: Link2,
  },
  {
    key: 'webchat',
    name: 'Webchat',
    desc: 'Tingkatkan potensi website anda.',
    bg: 'bg-gradient-to-br from-[#374151] to-[#111827]',
    icon: Globe,
  },
  {
    key: 'facebook',
    name: 'Messenger',
    desc: 'Balas DM halaman Facebook lebih responsif.',
    bg: 'bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8]',
    icon: MessageCircle,
  },
  {
    key: 'instagram',
    name: 'Instagram',
    desc: 'Kelola pesan & komentar DM Instagram terpadu.',
    bg: 'bg-gradient-to-br from-[#EC4899] via-[#A855F7] to-[#F97316]',
    icon: Instagram,
  },
  {
    key: 'telegram',
    name: 'Telegram',
    desc: 'Hubungkan bot Telegram untuk dukungan pelanggan.',
    bg: 'bg-gradient-to-br from-[#38BDF8] to-[#0284C7]',
    icon: Send,
  },
  {
    key: 'gmail',
    name: 'Gmail',
    desc: 'Kelola email pelanggan langsung di satu kotak masuk.',
    bg: 'bg-gradient-to-br from-[#EF4444] to-[#B91C1C]',
    icon: Mail,
  },
];

function ChannelTinyIcon({ type }: { type: ChannelType }) {
  const colorClass =
    type === 'whatsapp' || type === 'whatsapp_api'
      ? 'bg-[#16A34A] text-white'
      : type === 'instagram'
      ? 'bg-pink-500 text-white'
      : type === 'facebook'
      ? 'bg-blue-600 text-white'
      : type === 'telegram'
      ? 'bg-sky-500 text-white'
      : type === 'gmail'
      ? 'bg-red-500 text-white'
      : 'bg-gray-700 text-white';

  return (
    <span
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${colorClass}`}
    >
      {type === 'whatsapp' || type === 'whatsapp_api'
        ? 'W'
        : type === 'instagram'
        ? 'I'
        : type === 'facebook'
        ? 'M'
        : type === 'telegram'
        ? 'T'
        : type === 'gmail'
        ? 'G'
        : 'W'}
    </span>
  );
}

function DeliveryMark({ state, className = '' }: { state: DeliveryState; className?: string }) {
  if (state === 'none') return null;
  const marks = {
    pending: { Icon: Clock, color: 'text-[#6B7280]', label: 'Mengirim' },
    failed: { Icon: AlertCircle, color: 'text-[#9A3412]', label: 'Gagal terkirim' },
    sent: { Icon: Check, color: 'text-[#6B7280]', label: 'Terkirim' },
    delivered: { Icon: CheckCheck, color: 'text-[#6B7280]', label: 'Diterima' },
    read: { Icon: CheckCheck, color: 'text-[#16A34A]', label: 'Dibaca' },
  } as const;
  const { Icon, color, label } = marks[state];
  return (
    <span role="img" aria-label={label} title={label} data-delivery={state} className={`shrink-0 ${className}`}>
      <Icon className={`inline h-3.5 w-3.5 ${color}`} />
    </span>
  );
}

export function InboxModule({
  state,
  workspaceName,
  workerUrl,
  selectedConvId,
  onConfirm,
  onSelectConversation,
  onSendMessage,
  onRetryMessage,
  onUpdateConversation,
  onSimulateIncoming,
  onAiSuggest,
  onUpdateContact,
  onCreateLead,
  onUpdateLead,
  onGoToIntegrations,
  onGoToAgents,
  waSessionFilter = '',
}: InboxModuleProps) {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'unread' | 'unreplied' | 'waiting' | 'resolved'>('all');
  const [filterChannel, setFilterChannel] = useState('');
  const [filterLabel, setFilterLabel] = useState('');
  const [filterAgent, setFilterAgent] = useState('');
  const [showFiltersPopover, setShowFiltersPopover] = useState(false);

  // Mobile pane: 'list' | 'chat' | 'info'
  const [mobilePane, setMobilePane] = useState<'list' | 'chat' | 'info'>(selectedConvId ? 'chat' : 'list');
  // Desktop right contact info panel
  const [showRightPanel, setShowRightPanel] = useState(true);

  // Welcome screen accordion
  const [openStep, setOpenStep] = useState<number>(2);

  // Chat room states
  const [composerText, setComposerText] = useState('');
  const [isInternalMode, setIsInternalMode] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showMsgSearch, setShowMsgSearch] = useState(false);
  const [msgSearchQuery, setMsgSearchQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiHint, setAiHint] = useState<string | null>(null);

  // Right panel profile edit & lead quick-add
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    email: '',
    perusahaan: '',
    notes: '',
  });
  const [addingLead, setAddingLead] = useState(false);
  const [leadForm, setLeadForm] = useState({
    pipelineId: state.pipelines[0]?.id || '',
    stageId: state.pipelines[0]?.stages[0]?.id || '',
    title: '',
    value: '2500000',
  });

  // Percakapan juga bisa dibuka/ditutup dari luar modul (notifikasi, tombol Back).
  const [paneConvId, setPaneConvId] = useState(selectedConvId);
  if (paneConvId !== selectedConvId) {
    setPaneConvId(selectedConvId);
    setMobilePane(selectedConvId ? 'chat' : 'list');
    setShowMsgSearch(false);
    setMsgSearchQuery('');
    setShowEmojiPicker(false);
    setShowPlusMenu(false);
    setEditingProfile(false);
    setAddingLead(false);
  }

  const messageScroll = useStickToBottom();

  const chatOpen = Boolean(selectedConvId);
  useBackLayer(mobilePane === 'info' && chatOpen, () => setMobilePane('chat'));
  useBackLayer(showFiltersPopover, () => setShowFiltersPopover(false));
  useBackLayer(showMsgSearch && chatOpen, () => {
    setShowMsgSearch(false);
    setMsgSearchQuery('');
  });
  useBackLayer(showEmojiPicker && chatOpen, () => setShowEmojiPicker(false));
  useBackLayer(showPlusMenu && chatOpen, () => setShowPlusMenu(false));
  useBackLayer(composerText.startsWith('/') && chatOpen, () => setComposerText(''));
  useBackLayer(editingProfile && chatOpen, () => setEditingProfile(false));
  useBackLayer(addingLead && chatOpen, () => setAddingLead(false));

  const filteredConversations = useMemo(
    () =>
      filterConversations(state.conversations, state.contacts, {
        q: search,
        tab,
        channelId: filterChannel,
        labelId: filterLabel,
        agentId: filterAgent,
        sessionId: waSessionFilter && waSessionFilter !== 'all' ? waSessionFilter : '',
      }),
    [state.conversations, state.contacts, search, tab, filterChannel, filterLabel, filterAgent, waSessionFilter]
  );

  const counts = useMemo(() => {
    const scoped = waSessionFilter && waSessionFilter !== 'all'
      ? state.conversations.filter((c) => !c.waSessionId || c.waSessionId === waSessionFilter)
      : state.conversations;
    const unread = scoped.filter((c) => c.unreadCount > 0).length;
    const unreplied = scoped.filter((c) => {
      const ordered = [...c.messages].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      const last = [...ordered].reverse().find((m) => !m.isInternal);
      return last?.senderType === 'customer';
    }).length;
    const waiting = scoped.filter((c) => c.waitingRoom).length;
    const resolved = scoped.filter((c) => c.status === 'resolved').length;
    return { all: scoped.length, unread, unreplied, waiting, resolved };
  }, [state.conversations, waSessionFilter]);

  const selectedConv = useMemo(
    () => (selectedConvId ? state.conversations.find((c) => c.id === selectedConvId) || null : null),
    [state.conversations, selectedConvId]
  );

  const selectedContact = useMemo(
    () =>
      selectedConv
        ? state.contacts.find((c) => c.id === selectedConv.contactId) || null
        : null,
    [state.contacts, selectedConv]
  );

  const relatedLead = useMemo(() => {
    if (!selectedConv) return null;
    return (
      state.leads.find(
        (l) => l.conversationId === selectedConv.id || l.contactId === selectedConv.contactId
      ) || null
    );
  }, [state.leads, selectedConv]);

  // Quick reply '/' detection
  const showSlashMenu = composerText.startsWith('/');
  const filteredQuickReplies = useMemo(() => {
    if (!showSlashMenu) return [];
    const q = composerText.toLowerCase();
    return state.quickReplies.filter(
      (qr) =>
        qr.alias.toLowerCase().includes(q) ||
        qr.title.toLowerCase().includes(q) ||
        qr.text.toLowerCase().includes(q)
    );
  }, [showSlashMenu, composerText, state.quickReplies]);

  // Group messages by WIB date
  const groupedMessages = useMemo(() => {
    if (!selectedConv) return [];
    const query = msgSearchQuery.trim().toLowerCase();
    const ordered = [...selectedConv.messages].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const list = query
      ? ordered.filter((m) => m.text.toLowerCase().includes(query))
      : ordered;
    const groups: Array<{ dateLabel: string; items: typeof list }> = [];
    for (const msg of list) {
      const dateLabel = formatWibDateLong(msg.createdAt);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.dateLabel === dateLabel) {
        lastGroup.items.push(msg);
      } else {
        groups.push({ dateLabel, items: [msg] });
      }
    }
    return groups;
  }, [selectedConv, msgSearchQuery]);

  function openChat(convId: string) {
    onSelectConversation(convId);
    // Membuka ulang percakapan yang sudah tampil juga kembali ke pesan terbaru.
    messageScroll.jumpToBottom();
    setMobilePane('chat');
    setEditingProfile(false);
    setAddingLead(false);
    setAiHint(null);
  }

  function openWelcome() {
    onSelectConversation(null);
    setMobilePane('list');
  }

  async function submitMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!selectedConv || !composerText.trim()) return;
    const text = composerText.trim();
    setComposerText('');
    setShowEmojiPicker(false);
    setShowPlusMenu(false);
    // Pesan kiriman sendiri selalu diperlihatkan.
    messageScroll.jumpToBottom();
    await onSendMessage(selectedConv.id, {
      text,
      isInternal: isInternalMode,
      type: 'text',
    });
  }

  async function handleRequestAi() {
    if (!selectedConv) return;
    setAiLoading(true);
    setAiHint(null);
    try {
      const res = await onAiSuggest(selectedConv.id);
      setComposerText(res.suggestion);
      setIsInternalMode(false);
      setAiHint(
        res.source === 'gemini'
          ? `Disarankan oleh Gemini (${res.modelUsed})`
          : 'Disarankan oleh AI Copilot Lokal'
      );
    } finally {
      setAiLoading(false);
    }
  }

  function startEditProfile() {
    if (!selectedContact) return;
    setProfileForm({
      name: selectedContact.name,
      phone: selectedContact.phone,
      email: selectedContact.email,
      perusahaan: selectedContact.perusahaan || '',
      notes: selectedContact.notes || '',
    });
    setEditingProfile(true);
  }

  function saveProfileWithConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedContact) return;
    onConfirm({
      title: 'Simpan Perubahan Profil Kontak',
      message: `Simpan pembaruan data kontak "${profileForm.name}"?`,
      confirmLabel: 'Simpan Perubahan',
      onConfirm: async () => {
        await onUpdateContact(selectedContact.id, profileForm);
        setEditingProfile(false);
      },
    });
  }

  function toggleLabel(labelId: string) {
    if (!selectedConv) return;
    const exists = selectedConv.labelIds.includes(labelId);
    const next = exists
      ? selectedConv.labelIds.filter((id) => id !== labelId)
      : [...selectedConv.labelIds, labelId];
    void onUpdateConversation(selectedConv.id, { labelIds: next });
  }

  function submitQuickLead(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedConv || !selectedContact) return;
    const pipe = state.pipelines.find((p) => p.id === leadForm.pipelineId) || state.pipelines[0];
    const stg = pipe.stages.find((s) => s.id === leadForm.stageId) || pipe.stages[0];
    onConfirm({
      title: 'Tambah ke Pipelead',
      message: `Tambahkan "${leadForm.title || selectedContact.name}" ke ${pipe.name} (${stg.name})?`,
      confirmLabel: 'Tambah Lead',
      onConfirm: async () => {
        await onCreateLead({
          pipelineId: pipe.id,
          stageId: stg.id,
          contactId: selectedContact.id,
          conversationId: selectedConv.id,
          title: leadForm.title.trim() || `Deal ${selectedContact.name}`,
          value: Number(leadForm.value) || 0,
          assignedAgentId: selectedConv.assignedAgentId,
        });
        setAddingLead(false);
      },
    });
  }

  const activeFiltersCount = [filterChannel, filterLabel, filterAgent].filter(Boolean).length;

  return (
    <div className="flex h-full w-full min-w-0 max-w-full flex-col overflow-hidden bg-[#F3F4F6]">
      <div
        className={`shrink-0 border-b border-[#E5E7EB] bg-white px-2 py-1.5 sm:px-3 ${
          mobilePane !== 'list' ? 'hidden lg:block' : ''
        }`}
        data-testid="inbox-token-strip"
      >
        <GeminiUsageStrip
          testId="gemini-usage-inbox"
          workerUrl={workerUrl}
          requestConfirm={onConfirm}
          compact
        />
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
      {/* KOLOM 1: DAFTAR CHAT (~330px di desktop, penuh di HP saat pane === 'list') */}
      <section
        className={`${
          mobilePane === 'list' ? 'flex' : 'hidden lg:flex'
        } w-full lg:w-[330px] shrink-0 flex-col border-r border-[#E5E7EB] bg-white overflow-hidden`}
      >
        {/* Search bar + 3-dot filter + Home button */}
        <div className="relative flex items-center gap-1.5 px-3 pt-3 pb-2">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Pesan atau Pengguna"
              className="w-full rounded-lg border border-transparent bg-[#F3F4F6] py-2 pl-9 pr-3 text-xs text-[#111827] placeholder-[#9CA3AF] focus:border-[#16A34A] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <button
            type="button"
            onClick={openWelcome}
            title="Beranda Onboarding Urus Chat"
            aria-label="Beranda"
            className={`hidden lg:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              selectedConvId === null
                ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#F3F4F6]'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowFiltersPopover((v) => !v)}
            title="Filter Lanjutan (Saluran, Label, Agen)"
            aria-label="Filter Lanjutan"
            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              showFiltersPopover || activeFiltersCount > 0
                ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
            }`}
          >
            <MoreVertical className="h-4 w-4" />
            {activeFiltersCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#16A34A] text-[9px] font-bold text-white">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {/* Popover Filter Lanjutan */}
          {showFiltersPopover && (
            <div className="absolute right-3 top-12 z-30 w-64 rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111827]">Filter Lanjutan</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilterChannel('');
                    setFilterLabel('');
                    setFilterAgent('');
                  }}
                  className="text-[11px] font-medium text-[#16A34A] hover:underline"
                >
                  Reset
                </button>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6B7280]">Saluran</label>
                <select
                  value={filterChannel}
                  onChange={(e) => setFilterChannel(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                >
                  <option value="">Semua Saluran</option>
                  {state.channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6B7280]">Label</label>
                <select
                  value={filterLabel}
                  onChange={(e) => setFilterLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                >
                  <option value="">Semua Label</option>
                  {state.labels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6B7280]">Agen</label>
                <select
                  value={filterAgent}
                  onChange={(e) => setFilterAgent(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                >
                  <option value="">Semua Agen</option>
                  {state.agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Horizontal Filter Pills (persis SocialChat) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[#E5E7EB] px-3 pb-2.5">
          {[
            { key: 'all' as const, label: 'Semua', count: counts.all },
            { key: 'unread' as const, label: 'Belum dibaca', count: counts.unread },
            { key: 'unreplied' as const, label: 'Belum dibalas', count: counts.unreplied },
            { key: 'waiting' as const, label: 'Ruang Tunggu', count: counts.waiting },
            { key: 'resolved' as const, label: 'Selesai', count: counts.resolved },
          ].map((pill) => {
            const active = tab === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setTab(pill.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                }`}
              >
                <span>{pill.label}</span>
                {pill.count > 0 && (
                  <span
                    className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                      active ? 'bg-white text-[#16A34A]' : 'bg-[#16A34A] text-white'
                    }`}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Chat Items List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F3F4F6]">
          {filteredConversations.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[#6B7280]">
              {state.conversations.length === 0
                ? state.waSessions.some((s) => s.status === 'connected')
                  ? 'Belum ada pesan masuk.'
                  : 'Belum ada pesan masuk — hubungkan WhatsApp untuk mulai menerima pesan.'
                : 'Tidak ada percakapan yang cocok dengan filter ini.'}
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const ct = state.contacts.find((c) => c.id === conv.contactId);
              const ch = state.channels.find((c) => c.id === conv.channelId);
              const orderedMessages = [...conv.messages].sort(
                (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
              );
              const lastPublicMsg =
                [...orderedMessages].reverse().find((m) => !m.isInternal) ||
                orderedMessages[orderedMessages.length - 1];
              const isSelected = conv.id === selectedConvId;

              return (
                <button
                  key={conv.id}
                  type="button"
                  data-testid={`inbox-conv-${conv.id}`}
                  onClick={() => openChat(conv.id)}
                  className={`flex w-full items-start gap-3 px-3 py-3 text-left transition-colors ${
                    isSelected ? 'bg-[#F3F4F6]' : 'bg-white hover:bg-[#F9FAFB]'
                  }`}
                >
                  {/* Round Avatar */}
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E5E7EB] text-xs font-bold text-[#6B7280]">
                    {getInitials(ct?.name || 'UC')}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    {/* Top row: Name + Date */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-[#111827]">
                        {ct?.name || 'Pelanggan'}
                      </span>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          conv.unreadCount > 0 ? 'text-[#16A34A]' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {formatWibDateSlash(conv.lastMessageAt)}
                      </span>
                    </div>

                    {/* Preview row */}
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-[#6B7280]">
                        {lastPublicMsg && <DeliveryMark state={deliveryState(lastPublicMsg)} className="mr-1 inline" />}
                        {lastPublicMsg?.text || 'Belum ada pesan'}
                      </p>
                      {conv.unreadCount > 0 && (
                        <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#16A34A] px-1.5 text-[10px] font-bold text-white">
                          {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                        </span>
                      )}
                    </div>

                    {/* Bottom row: Channel icon + account name | Status pill */}
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <ChannelTinyIcon type={conv.channelType} />
                        <span className="truncate text-[11px] text-[#6B7280]">
                          {ch?.name || channelBadgeMeta(conv.channelType).label}
                        </span>
                      </div>
                      {conv.status === 'resolved' ? (
                        <span className="shrink-0 rounded-full border border-[#16A34A] bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                          Selesai
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-[#F97316] bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-semibold text-[#F97316]">
                          Menunggu
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* KOLOM 2: AREA TENGAH — WELCOME ONBOARDING (01-chat-empty.png) ATAU RUANG CHAT AKTIF (02-chat-active.png) */}
      <section
        data-testid="inbox-chat-pane"
        className={`${
          mobilePane === 'chat' ? 'flex' : 'hidden lg:flex'
        } min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}
      >
        {!selectedConv ? (
          /* LAYAR ONBOARDING PERSIS 01-chat-empty.png */
          <div className="flex-1 overflow-y-auto bg-[#F8FAFC] p-5 sm:p-8">
            <div className="mx-auto max-w-4xl space-y-6">
              {/* Greeting */}
              <div>
                <p className="text-xs font-medium text-[#6B7280]">Halo, {workspaceName}</p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
                  Mulai menggunakan Urus Chat
                </h1>
              </div>

              {/* Progress WhatsApp 2/3 */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#374151]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#16A34A] text-white">
                    <MessageCircle className="h-3 w-3" />
                  </span>
                  <span>Lengkapi WhatsApp 2/3</span>
                </div>

                {/* Accordion + Illustration Card */}
                <div className="grid grid-cols-1 gap-5 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs md:grid-cols-12">
                  {/* Left Accordion */}
                  <div className="md:col-span-7 divide-y divide-[#F3F4F6]">
                    {/* Step 1 */}
                    <div className="py-2.5 first:pt-0">
                      <button
                        type="button"
                        onClick={() => setOpenStep(openStep === 1 ? 0 : 1)}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                          <span className="text-sm font-semibold text-[#111827]">
                            Integrasikan WhatsApp
                          </span>
                        </div>
                        {openStep === 1 ? (
                          <ChevronUp className="h-4 w-4 text-[#6B7280]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#6B7280]" />
                        )}
                      </button>
                      {openStep === 1 && (
                        <div className="mt-2.5 pl-6.5 space-y-2.5">
                          <p className="text-xs leading-relaxed text-[#6B7280]">
                            Hubungkan nomor WhatsApp bisnis Anda melalui QR Baileys Worker 3894 atau
                            WhatsApp Cloud API agar seluruh chat masuk ke satu kotak masuk.
                          </p>
                          <button
                            type="button"
                            onClick={onGoToIntegrations}
                            className="rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#15803D] transition-colors"
                          >
                            HUBUNGKAN WHATSAPP
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Step 2 (default open persis screenshot) */}
                    <div className="py-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenStep(openStep === 2 ? 0 : 2)}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <CircleDot className="h-4 w-4 shrink-0 text-red-500" />
                          <span className="text-sm font-semibold text-[#111827]">
                            Tambahkan Agen
                          </span>
                        </div>
                        {openStep === 2 ? (
                          <ChevronUp className="h-4 w-4 text-[#6B7280]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#6B7280]" />
                        )}
                      </button>
                      {openStep === 2 && (
                        <div className="mt-2.5 pl-6.5 space-y-3">
                          <p className="text-xs leading-relaxed text-[#6B7280]">
                            Kolaborasikan pengelolaan percakapan dengan dukungan Agen untuk
                            meningkatkan interaksi dengan pelanggan. Bagikan percakapan secara
                            merata agar setiap Agen dapat berkontribusi secara efektif.
                          </p>
                          <button
                            type="button"
                            onClick={onGoToAgents}
                            className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-bold uppercase tracking-wide text-white shadow-xs hover:bg-[#15803D] transition-colors"
                          >
                            TAMBAH AGEN
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Step 3 */}
                    <div className="py-2.5 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setOpenStep(openStep === 3 ? 0 : 3)}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                          <span className="text-sm font-semibold text-[#111827]">
                            Mulai percakapan baru
                          </span>
                        </div>
                        {openStep === 3 ? (
                          <ChevronUp className="h-4 w-4 text-[#6B7280]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#6B7280]" />
                        )}
                      </button>
                      {openStep === 3 && (
                        <div className="mt-2.5 pl-6.5 space-y-2.5">
                          <p className="text-xs leading-relaxed text-[#6B7280]">
                            Pilih salah satu percakapan di panel sebelah kiri untuk membalas
                            pelanggan, menambahkan catatan internal, atau memakai Saran AI Gemini.
                          </p>
                          {state.conversations[0] && (
                            <button
                              type="button"
                              onClick={() => openChat(state.conversations[0].id)}
                              className="rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#15803D] transition-colors"
                            >
                              BUKA PERCAKAPAN PERTAMA
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Illustration Card (persis SocialChat purple card) */}
                  <div className="md:col-span-5 flex items-center justify-center">
                    <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#9333EA] via-[#A855F7] to-[#7C3AED] p-4 shadow-inner">
                      <div className="pointer-events-none absolute -left-3 -top-3 text-6xl font-black text-white/30 rotate-12 select-none">
                        +
                      </div>
                      <div className="pointer-events-none absolute -right-2 -top-4 text-7xl font-black text-white/35 -rotate-12 select-none">
                        +
                      </div>
                      <div className="pointer-events-none absolute bottom-1 right-6 text-5xl font-black text-white/25 rotate-45 select-none">
                        +
                      </div>
                      <div className="relative flex flex-col items-center gap-2">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/25 backdrop-blur-xs">
                          <Users className="h-9 w-9 text-white" />
                        </div>
                        <span className="rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-semibold text-white">
                          {state.agents.length} Agen Terdaftar
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Grid 8 Kartu Channel Berwarna (persis SocialChat) */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[#111827]">
                    Semua channel yang anda butuhkan tersedia!
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Semua channel komunikasi yang Anda butuhkan tersedia dalam satu platform,
                    memudahkan interaksi dan mendukung bisnis Anda.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {WELCOME_CHANNELS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={onGoToIntegrations}
                        className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white text-left transition-all hover:-translate-y-0.5 hover:border-[#16A34A] hover:shadow-md"
                      >
                        <div
                          className={`flex h-24 w-full items-center justify-center ${item.bg} p-4`}
                        >
                          <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/80 bg-white/15 text-white transition-transform group-hover:scale-110">
                            <Icon className="h-5 w-5" />
                          </div>
                        </div>
                        <div className="p-3">
                          <div className="text-[11px] font-medium text-[#6B7280]">{item.name}</div>
                          <div className="mt-0.5 text-xs font-bold leading-snug text-[#111827]">
                            {item.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* RUANG CHAT AKTIF PERSIS 02-chat-active.png */
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Chat Header (putih, border-b) */}
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3 sm:px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobilePane('list');
                    onSelectConversation(null);
                  }}
                  aria-label="Kembali ke daftar chat"
                  className="flex lg:hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E5E7EB] text-xs font-bold text-[#6B7280]">
                  {getInitials(selectedContact?.name || 'UC')}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="min-w-0 break-words text-sm font-bold leading-tight text-[#111827]">
                      {selectedContact?.name || 'Pelanggan'}
                    </h2>
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
                  </div>
                  <ContactPhone contact={selectedContact} className="text-[11px]" />
                  {/* Dropdown "Assign ke percakapan" persis SocialChat */}
                  <div className="flex items-center gap-1">
                    <select
                      aria-label="Assign agen ke percakapan"
                      value={selectedConv.assignedAgentId || ''}
                      onChange={(e) =>
                        void onUpdateConversation(selectedConv.id, {
                          assignedAgentId: e.target.value || null,
                        })
                      }
                      className="max-w-[190px] truncate rounded border-0 bg-transparent p-0 text-[11px] font-medium text-[#6B7280] focus:outline-none focus:ring-0 cursor-pointer hover:text-[#111827]"
                    >
                      <option value="">Assign ke percakapan</option>
                      {state.agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          Agen: {ag.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Header Controls */}
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateConversation(selectedConv.id, {
                      status: selectedConv.status === 'resolved' ? 'open' : 'resolved',
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedConv.status === 'resolved'
                      ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                      : 'border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {selectedConv.status === 'resolved' ? 'Buka Kembali' : 'Selesaikan'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMsgSearch((v) => !v);
                    setMsgSearchQuery('');
                  }}
                  title="Cari Pesan dalam Percakapan"
                  aria-label="Cari Pesan"
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                    showMsgSearch
                      ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
                  }`}
                >
                  <Search className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (window.innerWidth < 1280) {
                      setMobilePane(mobilePane === 'info' ? 'chat' : 'info');
                    } else {
                      setShowRightPanel((v) => !v);
                    }
                  }}
                  title="Info Kontak & Pipelead"
                  aria-label="Info Kontak"
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                    showRightPanel
                      ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
                  }`}
                >
                  <PanelRight className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Optional inline search bar */}
            {showMsgSearch && (
              <div className="flex items-center gap-2 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2">
                <Search className="h-3.5 w-3.5 text-[#6B7280]" />
                <input
                  type="text"
                  value={msgSearchQuery}
                  onChange={(e) => setMsgSearchQuery(e.target.value)}
                  placeholder="Cari isi pesan di percakapan ini..."
                  className="flex-1 bg-transparent text-xs text-[#111827] focus:outline-none"
                />
                {msgSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setMsgSearchQuery('')}
                    className="text-xs text-[#6B7280] hover:text-[#111827]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Chat Canvas (#ECEFF1 persis SocialChat) */}
            <div
              key={selectedConv.id}
              ref={messageScroll.ref}
              data-testid="inbox-message-scroll"
              className="min-h-0 flex-1 overflow-y-auto bg-[#ECEFF1] px-3 sm:px-5 py-4"
            >
              <div className="space-y-4">
                {groupedMessages.map((group) => (
                  <div key={group.dateLabel} className="space-y-2.5">
                    {/* Date Separator Pill */}
                    <div className="flex justify-center">
                      <span className="rounded-lg bg-white px-3 py-1 text-[11px] font-medium text-[#374151] shadow-xs">
                        {group.dateLabel}
                      </span>
                    </div>

                    {group.items.map((msg) => {
                      const isAgent = msg.senderType === 'agent';
                      if (msg.isInternal) {
                        return (
                          <div key={msg.id} className="flex justify-end">
                            <div className="max-w-[85%] sm:max-w-[70%] rounded-xl border border-[#FDE047] bg-[#FEF9C3] px-3.5 py-2.5 shadow-xs">
                              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold text-[#854D0E]">
                                <StickyNote className="h-3 w-3" />
                                <span>Catatan Internal · {msg.senderName}</span>
                              </div>
                              <p className="text-xs leading-relaxed text-[#422006] whitespace-pre-wrap break-words">
                                {msg.text}
                              </p>
                              <div className="mt-1 text-right text-[10px] text-[#A16207]">
                                {formatWibHourMin(msg.createdAt)}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isAgent ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] sm:max-w-[68%] rounded-xl px-3.5 py-2.5 shadow-xs ${
                              isAgent ? 'bg-[#DCFCE7] text-[#111827]' : 'bg-white text-[#111827]'
                            }`}
                          >
                            {!isAgent && (
                              <div className="mb-0.5 text-[11px] font-bold text-[#111827]">
                                {msg.senderName}
                              </div>
                            )}

                            {/* Media Attachment */}
                            {msg.media && (
                              <div className="mb-2 flex items-center gap-2 rounded-lg border border-black/10 bg-black/5 px-2.5 py-2">
                                {msg.media.kind === 'audio' ? (
                                  <Volume2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                                ) : (
                                  <FileText className="h-4 w-4 shrink-0 text-[#16A34A]" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-semibold text-[#111827]">
                                    {msg.media.filename}
                                  </div>
                                  <div className="text-[10px] text-[#6B7280]">
                                    {msg.media.sizeLabel}
                                  </div>
                                </div>
                                <Download className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
                              </div>
                            )}

                            {/* Interactive Message Preview */}
                            {msg.interactive && (
                              <div className="mb-2 rounded-lg border border-[#BBF7D0] bg-white p-2.5">
                                {msg.interactive.title && (
                                  <div className="text-xs font-bold text-[#111827]">
                                    {msg.interactive.title}
                                  </div>
                                )}
                                <p className="mt-1 text-xs text-[#374151]">{msg.interactive.body}</p>
                                {msg.interactive.footer && (
                                  <div className="mt-1 text-[10px] text-[#6B7280]">
                                    {msg.interactive.footer}
                                  </div>
                                )}
                                {msg.interactive.kind === 'button' && msg.interactive.buttons && (
                                  <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-2">
                                    {msg.interactive.buttons.map((btn) => (
                                      <span
                                        key={btn.id}
                                        className="rounded-md border border-[#16A34A]/30 bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-semibold text-[#15803D]"
                                      >
                                        {btn.label}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {msg.interactive.kind === 'list' && msg.interactive.sections && (
                                  <div className="mt-2 space-y-1.5 border-t border-[#E5E7EB] pt-2">
                                    {msg.interactive.sections.map((sec, idx) => (
                                      <div key={idx} className="space-y-1">
                                        <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                                          {sec.title}
                                        </div>
                                        {sec.rows.map((r) => (
                                          <div
                                            key={r.id}
                                            className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1"
                                          >
                                            <div className="text-[11px] font-semibold text-[#111827]">
                                              {r.title}
                                            </div>
                                            <div className="text-[10px] text-[#6B7280]">
                                              {r.description}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Text */}
                            {msg.text && (
                              <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                                {msg.text}
                              </p>
                            )}

                            {/* Footer timestamp + checkmarks */}
                            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#6B7280]">
                              <DeliveryMark state={deliveryState(msg)} />
                              <span>{formatWibHourMin(msg.createdAt)}</span>
                            </div>
                            {deliveryState(msg) === 'failed' && (
                              <div
                                data-testid={`msg-failed-${msg.id}`}
                                className="mt-1.5 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 border-t border-[#9A3412]/20 pt-1.5"
                              >
                                <span className="text-[11px] font-semibold text-[#9A3412]">
                                  {msg.deliveryError === 'unconfirmed'
                                    ? 'Belum dikonfirmasi WhatsApp'
                                    : 'Gagal terkirim'}
                                </span>
                                {selectedConv.channelType === 'whatsapp' && (
                                  <button
                                    type="button"
                                    data-testid={`msg-retry-${msg.id}`}
                                    onClick={() => void onRetryMessage(selectedConv.id, msg.id)}
                                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#78350F] px-3 py-1.5 text-[11px] font-semibold text-white"
                                  >
                                    <RotateCw className="h-3 w-3" />
                                    Coba lagi
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Composer (putih, persis SocialChat) */}
            <div
              data-testid="inbox-composer"
              className={`relative shrink-0 border-t border-[#E5E7EB] px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] ${
                isInternalMode ? 'bg-[#FEFCE8]' : 'bg-white'
              }`}
            >
              {/* Quick Reply '/' Popup */}
              {showSlashMenu && (
                <div className="absolute bottom-full left-3 right-3 mb-2 max-h-56 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-xl z-30">
                  <div className="mb-1.5 flex items-center justify-between px-2">
                    <span className="text-[11px] font-bold text-[#16A34A]">
                      Balasan Cepat (/shortcut)
                    </span>
                    <span className="text-[10px] text-[#6B7280]">Klik untuk menyisipkan</span>
                  </div>
                  {filteredQuickReplies.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-[#6B7280]">
                      Tidak ada balasan cepat yang cocok.
                    </p>
                  ) : (
                    filteredQuickReplies.map((qr) => (
                      <button
                        key={qr.id}
                        type="button"
                        onClick={() => setComposerText(qr.text)}
                        className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left hover:bg-[#F0FDF4]"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                            {qr.alias}
                          </span>
                          <span className="text-xs font-semibold text-[#111827]">{qr.title}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-[#6B7280]">{qr.text}</p>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Emoji Picker Popover */}
              {showEmojiPicker && (
                <div className="absolute bottom-full left-3 mb-2 rounded-xl border border-[#E5E7EB] bg-white p-2.5 shadow-xl z-30">
                  <div className="grid grid-cols-6 gap-1">
                    {EMOJI_LIST.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setComposerText((prev) => `${prev}${em}`);
                          setShowEmojiPicker(false);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-base hover:bg-[#F3F4F6]"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Plus (+) Menu Popover: Lampiran / Pesan Interaktif / Template WA / Simulasi */}
              {showPlusMenu && (
                <div className="absolute bottom-full left-10 mb-2 w-72 max-h-72 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-xl z-30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111827]">Kirim Konten & Aksi</span>
                    <button
                      type="button"
                      onClick={() => setShowPlusMenu(false)}
                      className="text-[#6B7280] hover:text-[#111827]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Simulasi Pesan Masuk */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowPlusMenu(false);
                      void onSimulateIncoming(selectedConv.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-2 text-left text-xs font-semibold text-orange-700 hover:bg-orange-100"
                  >
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                    <span>Simulasi Pesan Masuk Pelanggan</span>
                  </button>

                  {/* Pesan Interaktif */}
                  <div>
                    <div className="mb-1 text-[10px] font-bold uppercase text-[#6B7280]">
                      Pesan Interaktif
                    </div>
                    <div className="space-y-1">
                      {state.interactiveMessages.slice(0, 3).map((im) => (
                        <button
                          key={im.id}
                          type="button"
                          onClick={() => {
                            setShowPlusMenu(false);
                            void onSendMessage(selectedConv.id, {
                              text: im.body,
                              isInternal: false,
                              type: 'interactive',
                              interactive: im,
                            });
                          }}
                          className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-left text-xs hover:border-[#16A34A] hover:bg-[#F0FDF4]"
                        >
                          <span className="truncate font-medium text-[#111827]">{im.name}</span>
                          <span className="ml-2 shrink-0 rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] uppercase text-[#6B7280]">
                            {im.kind}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Template WhatsApp API */}
                  <div>
                    <div className="mb-1 text-[10px] font-bold uppercase text-[#6B7280]">
                      Template WhatsApp API
                    </div>
                    <div className="space-y-1">
                      {state.waTemplates
                        .filter((t) => t.status === 'APPROVED')
                        .slice(0, 3)
                        .map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              setShowPlusMenu(false);
                              void onSendMessage(selectedConv.id, {
                                text: tpl.body,
                                isInternal: false,
                                type: 'template',
                                templateName: tpl.name,
                              });
                            }}
                            className="flex w-full items-center gap-2 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-left text-xs hover:border-[#16A34A] hover:bg-[#F0FDF4]"
                          >
                            <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                            <span className="truncate font-medium text-[#111827]">{tpl.name}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Mode toggle + AI Gemini Suggestion row */}
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center rounded-lg bg-[#F3F4F6] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setIsInternalMode(false)}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      !isInternalMode
                        ? 'bg-white text-[#16A34A] shadow-xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    Balas
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInternalMode(true)}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      isInternalMode
                        ? 'bg-[#FEF08A] text-[#854D0E] shadow-xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    Catatan Internal
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {aiHint && (
                    <span className="hidden sm:inline text-[10px] font-medium text-[#16A34A]">
                      {aiHint}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleRequestAi()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#DCFCE7] transition-colors disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{aiLoading ? 'Menyusun...' : 'Saran AI Gemini'}</span>
                  </button>
                </div>
              </div>

              {/* Main Input Row persis SocialChat */}
              <form onSubmit={(e) => void submitMessage(e)} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEmojiPicker((v) => !v);
                    setShowPlusMenu(false);
                  }}
                  aria-label="Emoji"
                  title="Emoji"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  <Smile className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu((v) => !v);
                    setShowEmojiPicker(false);
                  }}
                  aria-label="Lampiran dan Template"
                  title="Lampiran, Pesan Interaktif, Template WA"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  <Plus className="h-5 w-5" />
                </button>

                <input
                  type="text"
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder={
                    isInternalMode
                      ? 'Tulis catatan internal khusus tim...'
                      : `Kirim pesan (/ balas cepat)`
                  }
                  className="min-w-0 flex-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-xs text-[#111827] placeholder-[#9CA3AF] focus:border-[#16A34A] focus:bg-white focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={!composerText.trim()}
                  aria-label="Kirim pesan"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-sm hover:bg-[#15803D] transition-colors disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </section>

      {/* KOLOM 3: PANEL KANAN INFO KONTAK & PIPELEAD (default tampil di xl saat chat aktif) */}
      {selectedConv && selectedContact && (showRightPanel || mobilePane === 'info') && (
        <aside
          className={`${
            mobilePane === 'info'
              ? 'flex w-full'
              : 'hidden xl:flex xl:w-[300px]'
          } shrink-0 flex-col border-l border-[#E5E7EB] bg-white overflow-y-auto`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobilePane('chat')}
                className="flex xl:hidden h-7 w-7 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6]"
                aria-label="Kembali ke chat"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold text-[#111827]">Detail Kontak</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowRightPanel(false);
                setMobilePane('chat');
              }}
              aria-label="Tutup panel kontak"
              className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-4 space-y-5">
            {/* Profil Kontak */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-sm font-bold text-[#15803D]">
                  {getInitials(selectedContact.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-[#111827]">
                    {selectedContact.name}
                  </div>
                  <ContactPhone contact={selectedContact} className="mt-0.5 text-xs" />
                </div>
              </div>

              {!editingProfile ? (
                <div className="space-y-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280]">Email</span>
                    <span className="truncate font-medium text-[#111827]">
                      {selectedContact.email || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280]">Perusahaan</span>
                    <span className="truncate font-medium text-[#111827]">
                      {selectedContact.perusahaan || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280]">Catatan</span>
                    <span className="truncate font-medium text-[#111827]">
                      {selectedContact.notes || '-'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={startEditProfile}
                    className="mt-2 w-full rounded-lg border border-[#D1D5DB] bg-white py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6]"
                  >
                    Edit Profil Kontak
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={saveProfileWithConfirm}
                  className="space-y-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4]/60 p-3"
                >
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    placeholder="Nama"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    placeholder="Nomor Telepon"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    placeholder="Email"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={profileForm.perusahaan}
                    onChange={(e) => setProfileForm({ ...profileForm, perusahaan: e.target.value })}
                    placeholder="Perusahaan"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={profileForm.notes}
                    onChange={(e) => setProfileForm({ ...profileForm, notes: e.target.value })}
                    placeholder="Catatan"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className="flex-1 rounded-lg border border-[#D1D5DB] bg-white py-1.5 text-xs font-medium text-[#374151]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-[#16A34A] py-1.5 text-xs font-semibold text-white hover:bg-[#15803D]"
                    >
                      Simpan
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Label Kontak */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                <Tag className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>Label Kontak</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {state.labels.map((lbl) => {
                  const active = selectedConv.labelIds.includes(lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleLabel(lbl.id)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                          : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: lbl.color }}
                      />
                      <span>{lbl.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pipelead Lead */}
            <div className="space-y-2 border-t border-[#E5E7EB] pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                  <UserPlus className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>Pipelead Lead</span>
                </div>
                {!relatedLead && !addingLead && (
                  <button
                    type="button"
                    onClick={() => {
                      setLeadForm({
                        pipelineId: state.pipelines[0]?.id || '',
                        stageId: state.pipelines[0]?.stages[0]?.id || '',
                        title: `Deal ${selectedContact.name}`,
                        value: '2500000',
                      });
                      setAddingLead(true);
                    }}
                    className="text-[11px] font-semibold text-[#16A34A] hover:underline"
                  >
                    + Tambah
                  </button>
                )}
              </div>

              {relatedLead ? (
                (() => {
                  const pipe =
                    state.pipelines.find((p) => p.id === relatedLead.pipelineId) ||
                    state.pipelines[0];
                  return (
                    <div className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                      <div className="text-xs font-bold text-[#111827]">{relatedLead.title}</div>
                      <div className="text-xs font-semibold text-[#16A34A]">
                        {formatRupiah(relatedLead.value)}
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-medium text-[#6B7280]">
                          Pindah Stage ({pipe?.name})
                        </label>
                        <select
                          value={relatedLead.stageId}
                          onChange={(e) =>
                            void onUpdateLead(relatedLead.id, { stageId: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                        >
                          {pipe?.stages.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['open', 'won', 'lost'] as const).map((st) => {
                          const active = relatedLead.status === st;
                          const label =
                            st === 'open' ? 'Terbuka' : st === 'won' ? 'Menang' : 'Kalah';
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => void onUpdateLead(relatedLead.id, { status: st })}
                              className={`rounded-lg py-1 text-[11px] font-semibold transition-colors ${
                                active
                                  ? st === 'won'
                                    ? 'bg-[#16A34A] text-white'
                                    : st === 'lost'
                                    ? 'bg-red-600 text-white'
                                    : 'bg-[#111827] text-white'
                                  : 'border border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#F3F4F6]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()
              ) : addingLead ? (
                <form
                  onSubmit={submitQuickLead}
                  className="space-y-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4]/60 p-3"
                >
                  <input
                    type="text"
                    required
                    value={leadForm.title}
                    onChange={(e) => setLeadForm({ ...leadForm, title: e.target.value })}
                    placeholder="Judul Lead"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={leadForm.value}
                    onChange={(e) => setLeadForm({ ...leadForm, value: e.target.value })}
                    placeholder="Estimasi Nilai (Rp)"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={leadForm.pipelineId}
                    onChange={(e) => {
                      const p = state.pipelines.find((x) => x.id === e.target.value);
                      setLeadForm({
                        ...leadForm,
                        pipelineId: e.target.value,
                        stageId: p?.stages[0]?.id || '',
                      });
                    }}
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs"
                  >
                    {state.pipelines.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAddingLead(false)}
                      className="flex-1 rounded-lg border border-[#D1D5DB] bg-white py-1.5 text-xs font-medium"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-[#16A34A] py-1.5 text-xs font-semibold text-white"
                    >
                      Tambah
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLeadForm({
                      pipelineId: state.pipelines[0]?.id || '',
                      stageId: state.pipelines[0]?.stages[0]?.id || '',
                      title: `Deal ${selectedContact.name}`,
                      value: '2500000',
                    });
                    setAddingLead(true);
                  }}
                  className="w-full rounded-xl border border-dashed border-[#D1D5DB] py-3 text-xs font-semibold text-[#16A34A] hover:border-[#16A34A] hover:bg-[#F0FDF4]"
                >
                  + Tambah ke Pipelead
                </button>
              )}
            </div>
          </div>
        </aside>
      )}
      </div>
    </div>
  );
}
