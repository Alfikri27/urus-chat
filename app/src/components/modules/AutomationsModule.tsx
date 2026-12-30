'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Edit3,
  Plus,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { GeminiUsageStrip } from '@/components/GeminiUsageStrip';
import { workerRequest } from '@/lib/api-client';
import { notifyGeminiUsageChanged } from '@/lib/gemini-cost';
import type {
  AiSettings,
  AppDataState,
  ChatbotFlow,
  ChatbotTriggerType,
  ConfirmRequest,
} from '@/lib/types';
import {
  channelBadgeMeta,
  formatWibDateShort,
  generateLocalAiSuggestion,
} from '@/lib/mock-data';

interface AutomationsModuleProps {
  state: AppDataState;
  workerUrl: string;
  workerOnline: boolean;
  onConfirm: (req: ConfirmRequest) => void;
  onSaveChatbot: (item: Omit<ChatbotFlow, 'id'>, id?: string) => Promise<void>;
  onDeleteChatbot: (id: string) => Promise<void>;
  onSaveAiSettings: (settings: AiSettings) => Promise<void>;
}

export function AutomationsModule({
  state,
  workerUrl,
  workerOnline,
  onConfirm,
  onSaveChatbot,
  onDeleteChatbot,
  onSaveAiSettings,
}: AutomationsModuleProps) {
  const [subMenu, setSubMenu] = useState<'ai' | 'builder'>('ai');

  // Urus AI Configuration state
  const [aiDraft, setAiDraft] = useState<AiSettings>(state.aiSettings);
  const [showAiConfig, setShowAiConfig] = useState(false);

  // Interactive Live Chat Preview state (right side)
  const [previewInput, setPreviewInput] = useState('');
  const [previewMessages, setPreviewMessages] = useState<
    Array<{ id: string; sender: 'customer' | 'ai'; text: string; time: string }>
  >([
    {
      id: 'p-1',
      sender: 'customer',
      text: 'Halo kak, stok paket hampers kopi Arabika masih ready gak ya? 🙏',
      time: '20:13',
    },
    {
      id: 'p-2',
      sender: 'ai',
      text: `Halo Kak! Masih ready kok 😊 Untuk paket hampers kopi ${state.aiSettings.businessName} mulai Rp165.000 sudah termasuk kartu ucapan custom. Mau langsung saya bantu buatkan pesanannya?`,
      time: '20:14',
    },
    {
      id: 'p-3',
      sender: 'customer',
      text: 'Boleh kak, saya ambil 5 box ya!',
      time: '20:14',
    },
  ]);

  // Chatbot Builder state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBotIds, setSelectedBotIds] = useState<string[]>([]);
  const [showBotModal, setShowBotModal] = useState(false);
  const [editingBot, setEditingBot] = useState<ChatbotFlow | null>(null);
  const [botName, setBotName] = useState('');
  const [botChannelIds, setBotChannelIds] = useState<string[]>(
    state.channels[0] ? [state.channels[0].id] : []
  );
  const [botTriggerType, setBotTriggerType] = useState<ChatbotTriggerType>('chat-in');
  const [botKeywords, setBotKeywords] = useState('harga, katalog, promo');
  const [botReplyText, setBotReplyText] = useState(
    'Halo Kak! Terima kasih sudah menghubungi Urus Chat. Berikut informasi katalog terbaru kami.'
  );
  const [botActive, setBotActive] = useState(true);
  useBackLayer(showBotModal, () => setShowBotModal(false));
  useBackLayer(showAiConfig && subMenu === 'ai', () => setShowAiConfig(false));

  const filteredChatbots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.chatbots;
    return state.chatbots.filter((b) => b.name.toLowerCase().includes(q));
  }, [state.chatbots, searchQuery]);

  async function handleSendPreview(e: React.FormEvent) {
    e.preventDefault();
    const text = previewInput.trim();
    if (!text) return;
    setPreviewInput('');
    setPreviewMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'customer', text, time: 'Baru saja' },
    ]);
    let reply = generateLocalAiSuggestion('Kak', text, aiDraft.businessName);
    if (workerOnline) {
      try {
        const res = await workerRequest<{ suggestion: string; source: string }>(
          workerUrl,
          '/api/ai/preview',
          { method: 'POST', body: JSON.stringify({ text }) },
          12000,
        );
        if (res.suggestion) reply = res.suggestion;
        if (res.source === 'gemini') notifyGeminiUsageChanged();
      } catch {
        // fallback lokal jika worker atau Gemini tidak menjawab
      }
    }
    setPreviewMessages((prev) => [
      ...prev,
      { id: `a-${Date.now() + 1}`, sender: 'ai', text: reply, time: 'Baru saja' },
    ]);
  }

  function openNewBotModal() {
    setEditingBot(null);
    setBotName('');
    setBotChannelIds(state.channels[0] ? [state.channels[0].id] : []);
    setBotTriggerType('chat-in');
    setBotKeywords('harga, katalog, promo');
    setBotReplyText('Halo Kak! Terima kasih sudah menghubungi kami. Ada yang bisa kami bantu?');
    setBotActive(true);
    setShowBotModal(true);
  }

  function openEditBotModal(bot: ChatbotFlow) {
    setEditingBot(bot);
    setBotName(bot.name);
    setBotChannelIds(bot.channelIds.length > 0 ? bot.channelIds : state.channels[0] ? [state.channels[0].id] : []);
    setBotTriggerType(bot.triggers[0]?.type || 'chat-in');
    setBotKeywords((bot.triggers[0]?.keywords || []).join(', '));
    setBotReplyText(bot.actions[0]?.value || '');
    setBotActive(bot.isActive);
    setShowBotModal(true);
  }

  function handleSubmitBot(e: React.FormEvent) {
    e.preventDefault();
    if (!botName.trim()) return;
    const payload: Omit<ChatbotFlow, 'id'> = {
      name: botName.trim(),
      channelIds: botChannelIds.length > 0 ? botChannelIds : [state.channels[0]?.id || 'ch-wa-1'],
      isActive: botActive,
      triggers: [
        {
          id: `trg-${Date.now()}`,
          type: botTriggerType,
          matchMode: 'contains',
          keywords: botKeywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
          labelIds: [],
        },
      ],
      actions: [
        {
          id: `act-${Date.now()}`,
          type: 'send-text',
          value: botReplyText.trim(),
          label: 'Kirim Balasan Teks',
        },
      ],
    };

    onConfirm({
      title: editingBot ? 'Simpan Perubahan Chatbot' : 'Buat Chatbot Builder Baru',
      message: `${editingBot ? 'Perbarui' : 'Simpan'} flow chatbot "${payload.name}"?`,
      confirmLabel: 'Simpan Chatbot',
      onConfirm: async () => {
        await onSaveChatbot(payload, editingBot?.id);
        setShowBotModal(false);
      },
    });
  }

  function toggleBotStatus(bot: ChatbotFlow) {
    onConfirm({
      title: bot.isActive ? 'Nonaktifkan Chatbot' : 'Aktifkan Chatbot',
      message: `${bot.isActive ? 'Nonaktifkan' : 'Aktifkan'} chatbot "${bot.name}"?`,
      confirmLabel: bot.isActive ? 'Nonaktifkan' : 'Aktifkan',
      onConfirm: () =>
        onSaveChatbot(
          {
            name: bot.name,
            channelIds: bot.channelIds,
            isActive: !bot.isActive,
            triggers: bot.triggers,
            actions: bot.actions,
            createdBy: bot.createdBy,
            updatedAt: bot.updatedAt,
          },
          bot.id
        ),
    });
  }

  return (
    <div className="flex min-h-full w-full max-w-full flex-col md:flex-row bg-[#F3F4F6]">
      {/* SUB-SIDEBAR PERSIS SOCIALCHAT (sc-03-chatbot.png & 05-chatbot-builder.png) */}
      <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-white">
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-xs font-bold text-[#16A34A]">Chatbot Automation</h2>
        </div>
        <nav className="flex md:flex-col gap-1 px-3 pb-3 md:pb-6" aria-label="Menu Chatbot Automation">
          <button
            type="button"
            onClick={() => setSubMenu('ai')}
            className={`rounded-lg px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${
              subMenu === 'ai'
                ? 'bg-[#F3F4F6] font-bold text-[#111827]'
                : 'font-medium text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            Chatbot AI
          </button>
          <button
            type="button"
            onClick={() => setSubMenu('builder')}
            className={`rounded-lg px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${
              subMenu === 'builder'
                ? 'bg-[#F3F4F6] font-bold text-[#111827]'
                : 'font-medium text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            Chatbot Builder
          </button>
        </nav>
      </aside>

      {/* MAIN CONTENT */}
      <div className="min-w-0 flex-1 bg-white">
        {subMenu === 'ai' ? (
          <div className="mx-auto max-w-6xl p-5 sm:p-8 lg:p-10">
            <div className="mb-4">
              <GeminiUsageStrip testId="gemini-usage-chatbot" workerUrl={workerUrl} requestConfirm={onConfirm} />
            </div>
            {/* SPLIT HERO + LIVE CHAT PREVIEW (PERSIS sc-03-chatbot.png, 100% URUS AI) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT: URUS AI BRAND + CONFIGURATION */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16A34A] text-white shadow-xs">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <span className="text-lg font-extrabold tracking-tight text-[#16A34A]">
                    Urus AI
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      aiDraft.enabled
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#F3F4F6] text-[#6B7280]'
                    }`}
                  >
                    {aiDraft.enabled ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>

                <div className="space-y-3">
                  <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight text-[#111827]">
                    Chatbot AI yang balasannya{' '}
                    <span className="text-[#16A34A]">kayak CS terbaikmu.</span>
                  </h1>
                  <p className="text-sm text-[#4B5563] leading-relaxed max-w-xl">
                    Urus AI membalas chat pelanggan secara otomatis, natural, dan siap bantu closing — langsung dari akun Urus Chat kamu yang sudah aktif. Tanpa perlu setup ribet, didukung Gemini & fallback cerdas lokal.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setShowAiConfig((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#15803D] transition-colors"
                  >
                    <span>{showAiConfig ? 'Tutup Pengaturan Urus AI' : 'Konfigurasi Urus AI Sekarang'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <span className="text-xs text-[#6B7280]">
                    Urus AI siap dipakai di workspace pribadi ini.
                  </span>
                </div>

                {/* KONFIGURASI URUS AI (INLINE EXPANDABLE / ALWAYS ACCESSIBLE) */}
                <div className="rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#111827]">Pengaturan Mesin Urus AI</div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={aiDraft.enabled}
                        onChange={(e) => setAiDraft({ ...aiDraft, enabled: e.target.checked })}
                        className="h-4 w-4 accent-[#16A34A]"
                      />
                      Aktifkan Balasan Otomatis Urus AI
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#374151]">Nama Bisnis</label>
                      <input
                        value={aiDraft.businessName}
                        onChange={(e) => setAiDraft({ ...aiDraft, businessName: e.target.value })}
                        className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#374151]">Gaya Bahasa (Tone)</label>
                      <input
                        value={aiDraft.tone}
                        onChange={(e) => setAiDraft({ ...aiDraft, tone: e.target.value })}
                        className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  {showAiConfig && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#374151]">Model Utama</label>
                        <input
                          value={aiDraft.primaryModel}
                          onChange={(e) => setAiDraft({ ...aiDraft, primaryModel: e.target.value })}
                          className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#374151]">Model Fallback</label>
                        <input
                          value={aiDraft.fallbackModel}
                          onChange={(e) => setAiDraft({ ...aiDraft, fallbackModel: e.target.value })}
                          className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-xs"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#374151]">
                      Instruksi & Pengetahuan Bisnis (System Prompt)
                    </label>
                    <textarea
                      rows={3}
                      value={aiDraft.persona}
                      onChange={(e) => setAiDraft({ ...aiDraft, persona: e.target.value })}
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white p-3 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onConfirm({
                        title: 'Simpan Pengaturan Urus AI',
                        message: `Simpan konfigurasi Urus AI untuk "${aiDraft.businessName}"?`,
                        confirmLabel: 'Simpan Urus AI',
                        onConfirm: () => onSaveAiSettings(aiDraft),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Simpan Pengaturan Urus AI
                  </button>
                </div>
              </div>

              {/* RIGHT: INTERACTIVE LIVE CHAT PREVIEW CARD (PERSIS sc-03-chatbot.png) */}
              <div className="lg:col-span-5">
                <div className="flex h-[480px] flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] shadow-sm">
                  {/* Preview Header */}
                  <div className="flex items-center gap-3 border-b border-[#E5E7EB] bg-white px-4 py-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-xs font-bold text-white">
                      AI
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#111827]">
                        {aiDraft.businessName}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#16A34A] font-medium">
                        <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                        <span>Urus AI · online</span>
                      </div>
                    </div>
                  </div>

                  {/* Chat Messages */}
                  <div className="flex-1 space-y-3 overflow-y-auto p-4">
                    {previewMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.sender === 'ai' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                            msg.sender === 'ai'
                              ? 'rounded-br-sm bg-[#16A34A] text-white'
                              : 'rounded-bl-sm border border-[#E5E7EB] bg-white text-[#111827]'
                          }`}
                        >
                          <p>{msg.text}</p>
                          <div
                            className={`mt-1 text-right text-[10px] ${
                              msg.sender === 'ai' ? 'text-white/80' : 'text-[#9CA3AF]'
                            }`}
                          >
                            {msg.time}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Test Input */}
                  <form
                    onSubmit={handleSendPreview}
                    className="flex items-center gap-2 border-t border-[#E5E7EB] bg-white p-3"
                  >
                    <input
                      value={previewInput}
                      onChange={(e) => setPreviewInput(e.target.value)}
                      placeholder="Uji ketik pesan pelanggan di sini..."
                      className="flex-1 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2 text-xs focus:border-[#16A34A] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Kirim simulasi ke Urus AI"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white hover:bg-[#15803D]"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* CHATBOT BUILDER VIEW (PERSIS 05-chatbot-builder.png) */
          <div className="p-4 sm:p-6 space-y-4">
            <h1 className="text-lg font-bold text-[#111827]">Chatbot Builder</h1>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari Chatbot Interactive"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-xs focus:border-[#16A34A] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={openNewBotModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#15803D]"
              >
                <Plus className="h-4 w-4" />
                Tambah
              </button>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                    <tr>
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={
                            filteredChatbots.length > 0 &&
                            selectedBotIds.length === filteredChatbots.length
                          }
                          onChange={(e) =>
                            setSelectedBotIds(
                              e.target.checked ? filteredChatbots.map((b) => b.id) : []
                            )
                          }
                          className="accent-[#16A34A]"
                        />
                      </th>
                      <th className="px-4 py-3 font-semibold">Nama</th>
                      <th className="px-4 py-3 font-semibold">Channel</th>
                      <th className="px-4 py-3 font-semibold">Dibuat Oleh</th>
                      <th className="px-4 py-3 font-semibold">Terakhir Diubah</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredChatbots.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-14 text-center">
                          <div className="flex flex-col items-center gap-3">
                            <Bot className="h-10 w-10 text-[#9CA3AF]" />
                            <div className="text-xs text-[#6B7280]">
                              Belum ada data Chatbot Builder
                            </div>
                            <button
                              type="button"
                              onClick={openNewBotModal}
                              className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                            >
                              Tambah Chatbot Builder
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredChatbots.map((bot) => (
                        <tr key={bot.id} className="hover:bg-[#F9FAFB]">
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={selectedBotIds.includes(bot.id)}
                              onChange={(e) =>
                                setSelectedBotIds((prev) =>
                                  e.target.checked
                                    ? [...prev, bot.id]
                                    : prev.filter((id) => id !== bot.id)
                                )
                              }
                              className="accent-[#16A34A]"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#111827]">{bot.name}</div>
                            <div className="text-[11px] text-[#6B7280]">
                              Kata kunci: {(bot.triggers[0]?.keywords || []).join(', ') || 'Semua pesan masuk'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {bot.channelIds.map((cid) => {
                                const ch = state.channels.find((c) => c.id === cid);
                                if (!ch) return null;
                                const meta = channelBadgeMeta(ch.type);
                                return (
                                  <span
                                    key={cid}
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.bg} ${meta.text}`}
                                  >
                                    {ch.name}
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[#4B5563]">
                            {bot.createdBy || state.agents[0]?.name || 'Admin'}
                          </td>
                          <td className="px-4 py-3 text-[#4B5563] whitespace-nowrap">
                            {bot.updatedAt ? formatWibDateShort(bot.updatedAt) : '25 Des, 11:00 WIB'}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => toggleBotStatus(bot)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${
                                bot.isActive
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#F3F4F6] text-[#6B7280]'
                              }`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  bot.isActive ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'
                                }`}
                              />
                              {bot.isActive ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditBotModal(bot)}
                                className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#4B5563] hover:bg-[#F3F4F6]"
                                aria-label={`Edit ${bot.name}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onConfirm({
                                    title: 'Hapus Chatbot Builder',
                                    message: `Hapus flow chatbot "${bot.name}" secara permanen?`,
                                    confirmLabel: 'Hapus',
                                    variant: 'danger',
                                    onConfirm: () => onDeleteChatbot(bot.id),
                                  })
                                }
                                className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                                aria-label={`Hapus ${bot.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL TAMBAH / EDIT CHATBOT */}
      {showBotModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitBot}
            className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">
                {editingBot ? 'Edit Chatbot Builder' : 'Tambah Chatbot Builder'}
              </h3>
              <button
                type="button"
                onClick={() => setShowBotModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Nama Chatbot</label>
              <input
                required
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                placeholder="Contoh: Bot Katalog & Pricelist"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Pilih Channel</label>
              <div className="flex flex-wrap gap-1.5">
                {state.channels.map((ch) => {
                  const checked = botChannelIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() =>
                        setBotChannelIds((prev) =>
                          checked ? prev.filter((id) => id !== ch.id) : [...prev, ch.id]
                        )
                      }
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        checked
                          ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                          : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                      }`}
                    >
                      {ch.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Pemicu (Trigger)</label>
                <select
                  value={botTriggerType}
                  onChange={(e) => setBotTriggerType(e.target.value as ChatbotTriggerType)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                >
                  <option value="chat-in">Pesan Masuk (Kata Kunci)</option>
                  <option value="label">Penambahan Label</option>
                  <option value="pipelead">Perubahan Pipelead</option>
                  <option value="interactive-message">Klik Pesan Interaktif</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Kata Kunci (pisah koma)</label>
                <input
                  value={botKeywords}
                  onChange={(e) => setBotKeywords(e.target.value)}
                  placeholder="harga, katalog, order"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Pesan Balasan Otomatis</label>
              <textarea
                required
                rows={3}
                value={botReplyText}
                onChange={(e) => setBotReplyText(e.target.value)}
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 text-xs"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={botActive}
                onChange={(e) => setBotActive(e.target.checked)}
                className="accent-[#16A34A]"
              />
              Aktifkan Chatbot setelah disimpan
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBotModal(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#374151]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Simpan Chatbot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
