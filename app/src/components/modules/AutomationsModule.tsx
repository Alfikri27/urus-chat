'use client';

import React, { useState } from 'react';
import {
  Bot,
  Clock,
  Edit3,
  MessageSquareText,
  Plus,
  Power,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  AppDataState,
  AutoResponseConfig,
  ChatAutomation,
  ChatbotAction,
  ChatbotActionType,
  ChatbotFlow,
  ChatbotTrigger,
  ChatbotTriggerType,
  ConfirmRequest,
} from '@/lib/types';
import { makeClientId } from '@/lib/mock-data';

interface AutomationsModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onSaveAutoResponse: (cfg: AutoResponseConfig) => Promise<void>;
  onSaveChatAutomation: (item: Omit<ChatAutomation, 'id'>, id?: string) => Promise<void>;
  onDeleteChatAutomation: (id: string) => Promise<void>;
  onSaveChatbot: (item: Omit<ChatbotFlow, 'id'>, id?: string) => Promise<void>;
  onDeleteChatbot: (id: string) => Promise<void>;
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const TRIGGER_OPTIONS: Array<{ value: ChatbotTriggerType; label: string }> = [
  { value: 'chat-in', label: 'Pesan Masuk (chat-in)' },
  { value: 'label', label: 'Label Kontak (label)' },
  { value: 'pipelead', label: 'Lead Pipeline (pipelead)' },
  { value: 'last-message', label: 'Pesan Terakhir (last-message)' },
  { value: 'last-message-customer', label: 'Pesan Terakhir Pelanggan (last-message-customer)' },
  { value: 'recurring', label: 'Berulang / Jadwal (recurring)' },
  { value: 'interactive-message', label: 'Balasan Pesan Interaktif (interactive-message)' },
];

const ACTION_OPTIONS: Array<{ value: ChatbotActionType; label: string }> = [
  { value: 'send-text', label: 'Kirim Pesan Teks' },
  { value: 'send-template', label: 'Kirim Template WhatsApp' },
  { value: 'send-interactive', label: 'Kirim Pesan Interaktif' },
  { value: 'add-label', label: 'Tambahkan Label Kontak' },
  { value: 'assign-agent', label: 'Tugaskan ke Agen' },
  { value: 'move-pipeline', label: 'Pindahkan Pipeline Stage' },
  { value: 'ai-copilot', label: 'Balas dengan AI Gemini Copilot' },
];

export function AutomationsModule({
  state,
  onConfirm,
  onSaveAutoResponse,
  onSaveChatAutomation,
  onDeleteChatAutomation,
  onSaveChatbot,
  onDeleteChatbot,
}: AutomationsModuleProps) {
  const [subTab, setSubTab] = useState<'auto' | 'messages' | 'chatbot'>('auto');

  // Sub-tab A: Auto Response draft state
  const [autoDraft, setAutoDraft] = useState<AutoResponseConfig>(state.autoResponse);

  // Sub-tab B: Chat Automations form
  const [showAutoForm, setShowAutoForm] = useState(false);
  const [editingAutoId, setEditingAutoId] = useState<string | null>(null);
  const [autoName, setAutoName] = useState('');
  const [autoTrigger, setAutoTrigger] = useState('keyword');
  const [autoKeywords, setAutoKeywords] = useState('');
  const [autoChannels, setAutoChannels] = useState<string[]>(['ch-wa-1']);
  const [autoActive, setAutoActive] = useState(true);
  const [autoSeq, setAutoSeq] = useState<Array<{ id: string; delaySeconds: number; text: string }>>([
    { id: 'seq-1', delaySeconds: 2, text: '' },
  ]);

  // Sub-tab C: Chatbot Builder form
  const [showBotForm, setShowBotForm] = useState(false);
  const [editingBotId, setEditingBotId] = useState<string | null>(null);
  const [botName, setBotName] = useState('');
  const [botChannels, setBotChannels] = useState<string[]>(['ch-wa-1', 'ch-wa-api']);
  const [botActive, setBotActive] = useState(true);
  const [botTriggers, setBotTriggers] = useState<ChatbotTrigger[]>([
    { id: 'tr-1', type: 'chat-in', matchMode: 'contains', keywords: ['promo'], labelIds: [] },
  ]);
  const [botActions, setBotActions] = useState<ChatbotAction[]>([
    { id: 'ac-1', type: 'send-text', value: 'Halo! Berikut info promo terbaru kami.', label: 'Kirim teks balasan' },
  ]);

  function updateScheduleDay(
    mode: 'online' | 'offline',
    dayIdx: number,
    patch: Partial<{ enabled: boolean; start: string; end: string }>
  ) {
    setAutoDraft((prev) => ({
      ...prev,
      [mode]: {
        ...prev[mode],
        schedule: prev[mode].schedule.map((d) => (d.day === dayIdx ? { ...d, ...patch } : d)),
      },
    }));
  }

  function handleConfirmSaveAutoResponse() {
    onConfirm({
      title: 'Simpan Pengaturan Balasan Otomatis',
      message:
        'Simpan perubahan teks balasan otomatis dan jadwal jam kerja WIB (Online & Offline)?',
      confirmLabel: 'Simpan Pengaturan',
      onConfirm: () => onSaveAutoResponse(autoDraft),
    });
  }

  function openNewChatAuto() {
    setEditingAutoId(null);
    setAutoName('');
    setAutoTrigger('keyword');
    setAutoKeywords('harga, promo');
    setAutoChannels([state.channels[0]?.id || 'ch-wa-1']);
    setAutoActive(true);
    setAutoSeq([{ id: makeClientId('am'), delaySeconds: 3, text: '' }]);
    setShowAutoForm(true);
  }

  function openEditChatAuto(item: ChatAutomation) {
    setEditingAutoId(item.id);
    setAutoName(item.name);
    setAutoTrigger(item.triggerType);
    setAutoKeywords(item.keywords.join(', '));
    setAutoChannels(item.channelIds);
    setAutoActive(item.isActive);
    setAutoSeq(item.messages.length ? item.messages : [{ id: makeClientId('am'), delaySeconds: 3, text: '' }]);
    setShowAutoForm(true);
  }

  function handleConfirmSaveChatAuto(e: React.FormEvent) {
    e.preventDefault();
    if (!autoName.trim()) return;
    const payload: Omit<ChatAutomation, 'id'> = {
      name: autoName.trim(),
      channelIds: autoChannels,
      triggerType: autoTrigger,
      keywords: autoKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
      isActive: autoActive,
      messages: autoSeq.filter((m) => m.text.trim()),
    };
    onConfirm({
      title: editingAutoId ? 'Simpan Perubahan Otomasi Pesan' : 'Buat Otomasi Pesan Baru',
      message: `Simpan otomasi "${payload.name}" dengan ${payload.messages.length} pesan berurutan?`,
      confirmLabel: 'Simpan Otomasi',
      onConfirm: async () => {
        await onSaveChatAutomation(payload, editingAutoId || undefined);
        setShowAutoForm(false);
        setEditingAutoId(null);
      },
    });
  }

  function openNewChatbot() {
    setEditingBotId(null);
    setBotName('');
    setBotChannels([state.channels[0]?.id || 'ch-wa-1']);
    setBotActive(true);
    setBotTriggers([
      { id: makeClientId('trg'), type: 'chat-in', matchMode: 'contains', keywords: ['katalog'], labelIds: [] },
    ]);
    setBotActions([
      { id: makeClientId('act'), type: 'send-text', value: 'Halo! Berikut info produk kami.', label: 'Kirim teks balasan' },
    ]);
    setShowBotForm(true);
  }

  function openEditChatbot(bot: ChatbotFlow) {
    setEditingBotId(bot.id);
    setBotName(bot.name);
    setBotChannels(bot.channelIds);
    setBotActive(bot.isActive);
    setBotTriggers(bot.triggers.length ? bot.triggers : []);
    setBotActions(bot.actions.length ? bot.actions : []);
    setShowBotForm(true);
  }

  function handleConfirmSaveChatbot(e: React.FormEvent) {
    e.preventDefault();
    if (!botName.trim()) return;
    const payload: Omit<ChatbotFlow, 'id'> = {
      name: botName.trim(),
      channelIds: botChannels,
      isActive: botActive,
      triggers: botTriggers,
      actions: botActions,
    };
    onConfirm({
      title: editingBotId ? 'Simpan Perubahan Flow Chatbot' : 'Buat Flow Chatbot Baru',
      message: `Simpan flow chatbot "${payload.name}" (${payload.triggers.length} trigger, ${payload.actions.length} aksi)?`,
      confirmLabel: 'Simpan Chatbot',
      onConfirm: async () => {
        await onSaveChatbot(payload, editingBotId || undefined);
        setShowBotForm(false);
        setEditingBotId(null);
      },
    });
  }

  return (
    <div className="min-h-full w-full max-w-full overflow-x-hidden p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-cocoa-900">Otomasi & Chatbot Builder</h1>
        <p className="text-xs sm:text-sm text-cocoa-600">
          Atur balasan otomatis jam kerja WIB, pesan berurutan, hingga alur chatbot multi-saluran.
        </p>
      </div>

      {/* 3 Sub-Tabs ala SocialChat */}
      <div className="flex flex-wrap gap-2 border-b border-cream-200 pb-3">
        {[
          { key: 'auto' as const, label: 'Balasan Otomatis', icon: Clock },
          { key: 'messages' as const, label: 'Otomasi Pesan', icon: MessageSquareText },
          { key: 'chatbot' as const, label: 'Chatbot Builder', icon: Bot },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                active
                  ? 'bg-cocoa-800 text-cream-50 shadow-xs'
                  : 'border border-cream-200 bg-white text-cocoa-700 hover:bg-cream-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB A: BALASAN OTOMATIS */}
      {subTab === 'auto' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cream-200 bg-white p-4">
            <div className="text-xs sm:text-sm text-cocoa-800">
              Zona Waktu Operasional:{' '}
              <strong className="rounded-lg bg-cream-100 px-2 py-0.5 text-cocoa-900">
                {autoDraft.timezone} (WIB)
              </strong>
            </div>
            <button
              type="button"
              onClick={handleConfirmSaveAutoResponse}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
            >
              <Save className="h-4 w-4" />
              Simpan Balasan Otomatis
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {(['online', 'offline'] as const).map((mode) => {
              const cfg = autoDraft[mode];
              return (
                <div
                  key={mode}
                  className="rounded-2xl border border-cream-200 bg-white p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-cocoa-900">
                        {mode === 'online'
                          ? 'Mode Online (Jam Kerja)'
                          : 'Mode Offline (Di Luar Jam Kerja)'}
                      </h2>
                      <p className="text-[11px] text-cocoa-600">
                        {mode === 'online'
                          ? 'Dikirim otomatis saat pesan masuk dalam jam operasional.'
                          : 'Dikirim otomatis saat tim sedang tutup / di luar jam kerja.'}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-cocoa-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) =>
                          setAutoDraft((prev) => ({
                            ...prev,
                            [mode]: { ...prev[mode], enabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cocoa-800"
                      />
                      {cfg.enabled ? 'Aktif' : 'Nonaktif'}
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                      Teks Balasan Otomatis
                    </label>
                    <textarea
                      rows={3}
                      value={cfg.message}
                      onChange={(e) =>
                        setAutoDraft((prev) => ({
                          ...prev,
                          [mode]: { ...prev[mode], message: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-cream-200 bg-cream-50 p-3 text-xs sm:text-sm text-cocoa-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-cocoa-800">
                      Jadwal Jam Kerja (Minggu - Sabtu · WIB)
                    </div>
                    <div className="space-y-1.5">
                      {cfg.schedule.map((item) => (
                        <div
                          key={item.day}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cream-100 bg-cream-50/70 px-3 py-2 text-xs"
                        >
                          <label className="inline-flex items-center gap-2 font-medium text-cocoa-900 w-24">
                            <input
                              type="checkbox"
                              checked={item.enabled}
                              onChange={(e) =>
                                updateScheduleDay(mode, item.day, { enabled: e.target.checked })
                              }
                              className="h-3.5 w-3.5 accent-cocoa-800"
                            />
                            {DAY_NAMES[item.day]}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="time"
                              disabled={!item.enabled}
                              value={item.start}
                              onChange={(e) =>
                                updateScheduleDay(mode, item.day, { start: e.target.value })
                              }
                              className="rounded-lg border border-cream-200 bg-white px-2 py-1 text-xs disabled:opacity-40"
                            />
                            <span className="text-cocoa-600">-</span>
                            <input
                              type="time"
                              disabled={!item.enabled}
                              value={item.end}
                              onChange={(e) =>
                                updateScheduleDay(mode, item.day, { end: e.target.value })
                              }
                              className="rounded-lg border border-cream-200 bg-white px-2 py-1 text-xs disabled:opacity-40"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB B: OTOMASI PESAN */}
      {subTab === 'messages' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cocoa-900">
              Daftar Otomasi Pesan Berurutan ({state.chatAutomations.length})
            </h2>
            <button
              type="button"
              onClick={openNewChatAuto}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
            >
              <Plus className="h-4 w-4" />
              Tambah Otomasi
            </button>
          </div>

          {showAutoForm && (
            <form
              onSubmit={handleConfirmSaveChatAuto}
              className="rounded-2xl border border-sand-300 bg-white p-4 space-y-3 shadow-xs"
            >
              <div className="text-sm font-bold text-cocoa-900">
                {editingAutoId ? 'Edit Otomasi Pesan' : 'Buat Otomasi Pesan Baru'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={autoName}
                  onChange={(e) => setAutoName(e.target.value)}
                  placeholder="Nama Otomasi"
                  className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
                <select
                  value={autoTrigger}
                  onChange={(e) => setAutoTrigger(e.target.value)}
                  className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                >
                  <option value="keyword">Trigger Kata Kunci</option>
                  <option value="first-chat">Pesan Pertama</option>
                  <option value="resolved">Setelah Tiket Selesai</option>
                </select>
                <input
                  value={autoKeywords}
                  onChange={(e) => setAutoKeywords(e.target.value)}
                  placeholder="Kata kunci (pisah koma)"
                  className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cocoa-800">Urutan Pesan (Sequence)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAutoSeq((prev) => [
                        ...prev,
                        { id: makeClientId('am'), delaySeconds: 5, text: '' },
                      ])
                    }
                    className="text-xs font-semibold text-caramel-600 hover:underline"
                  >
                    + Tambah Langkah Pesan
                  </button>
                </div>
                {autoSeq.map((step, idx) => (
                  <div key={step.id} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="number"
                      min={0}
                      value={step.delaySeconds}
                      onChange={(e) =>
                        setAutoSeq((prev) =>
                          prev.map((x) =>
                            x.id === step.id
                              ? { ...x, delaySeconds: Math.max(0, Number(e.target.value) || 0) }
                              : x
                          )
                        )
                      }
                      className="w-full sm:w-28 rounded-xl border border-cream-200 bg-cream-50 px-2.5 py-2 text-xs"
                      placeholder="Jeda (dtk)"
                    />
                    <input
                      required
                      value={step.text}
                      onChange={(e) =>
                        setAutoSeq((prev) =>
                          prev.map((x) => (x.id === step.id ? { ...x, text: e.target.value } : x))
                        )
                      }
                      placeholder={`Isi pesan langkah #${idx + 1}...`}
                      className="flex-1 rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                    />
                    {autoSeq.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setAutoSeq((prev) => prev.filter((x) => x.id !== step.id))}
                        className="rounded-xl bg-red-50 px-2.5 py-2 text-xs text-red-700"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAutoForm(false)}
                  className="rounded-xl border border-cream-200 px-3.5 py-2 text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-white"
                >
                  Simpan Otomasi
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.chatAutomations.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-cream-200 bg-white p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-cocoa-900">{item.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-cream-200 text-cocoa-700'
                        }`}
                      >
                        {item.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-cocoa-600">
                      Trigger: <strong>{item.triggerType}</strong>
                      {item.keywords.length ? ` · Kata kunci: ${item.keywords.join(', ')}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: item.isActive ? 'Nonaktifkan Otomasi' : 'Aktifkan Otomasi',
                          message: `Ubah status otomasi "${item.name}" menjadi ${
                            item.isActive ? 'Nonaktif' : 'Aktif'
                          }?`,
                          confirmLabel: 'Ubah Status',
                          onConfirm: () =>
                            onSaveChatAutomation(
                              {
                                name: item.name,
                                channelIds: item.channelIds,
                                triggerType: item.triggerType,
                                keywords: item.keywords,
                                isActive: !item.isActive,
                                messages: item.messages,
                              },
                              item.id
                            ),
                        })
                      }
                      className="rounded-lg border border-cream-200 p-1.5 text-cocoa-700 hover:bg-cream-100"
                      title="Toggle aktif/nonaktif"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditChatAuto(item)}
                      className="rounded-lg border border-cream-200 p-1.5 text-cocoa-700 hover:bg-cream-100"
                      title="Edit"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: 'Hapus Otomasi Pesan',
                          message: `Hapus otomasi "${item.name}"?`,
                          confirmLabel: 'Hapus',
                          variant: 'danger',
                          onConfirm: () => onDeleteChatAutomation(item.id),
                        })
                      }
                      className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                      title="Hapus"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {item.messages.map((m, idx) => (
                    <div
                      key={m.id}
                      className="rounded-xl bg-cream-50 px-3 py-2 text-xs text-cocoa-800 border border-cream-100"
                    >
                      <span className="font-bold text-caramel-600 mr-1.5">
                        #{idx + 1} (+{m.delaySeconds} dtk):
                      </span>
                      {m.text}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB C: CHATBOT BUILDER */}
      {subTab === 'chatbot' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cocoa-900">
              Flow Chatbot Builder ({state.chatbots.length})
            </h2>
            <button
              type="button"
              onClick={openNewChatbot}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
            >
              <Plus className="h-4 w-4" />
              Buat Flow Chatbot
            </button>
          </div>

          {showBotForm && (
            <form
              onSubmit={handleConfirmSaveChatbot}
              className="rounded-2xl border border-sand-300 bg-white p-4 sm:p-5 space-y-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-cocoa-900">
                  {editingBotId ? 'Edit Flow Chatbot' : 'Editor Flow Chatbot Baru'}
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-cocoa-800">
                  <input
                    type="checkbox"
                    checked={botActive}
                    onChange={(e) => setBotActive(e.target.checked)}
                    className="h-4 w-4 accent-cocoa-800"
                  />
                  Status Aktif
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                    Nama Flow Chatbot
                  </label>
                  <input
                    required
                    value={botName}
                    onChange={(e) => setBotName(e.target.value)}
                    placeholder="Misal: Bot Tanya Harga & Promo Hampers"
                    className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                    Saluran Aktif
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {state.channels.map((ch) => {
                      const on = botChannels.includes(ch.id);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() =>
                            setBotChannels((prev) =>
                              prev.includes(ch.id)
                                ? prev.filter((x) => x !== ch.id)
                                : [...prev, ch.id]
                            )
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            on
                              ? 'bg-cocoa-800 text-cream-50'
                              : 'border border-cream-200 bg-cream-50 text-cocoa-700'
                          }`}
                        >
                          {ch.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Triggers */}
              <div className="space-y-2 rounded-xl border border-cream-200 bg-cream-50/70 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cocoa-900">1. Triggers (Pemicu)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setBotTriggers((prev) => [
                        ...prev,
                        {
                          id: makeClientId('trg'),
                          type: 'chat-in',
                          matchMode: 'contains',
                          keywords: [],
                          labelIds: [],
                        },
                      ])
                    }
                    className="text-xs font-semibold text-caramel-600 hover:underline"
                  >
                    + Tambah Trigger
                  </button>
                </div>

                {botTriggers.map((trg) => (
                  <div
                    key={trg.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-cream-200 bg-white p-2.5"
                  >
                    <select
                      value={trg.type}
                      onChange={(e) =>
                        setBotTriggers((prev) =>
                          prev.map((x) =>
                            x.id === trg.id
                              ? { ...x, type: e.target.value as ChatbotTriggerType }
                              : x
                          )
                        )
                      }
                      className="sm:col-span-4 rounded-lg border border-cream-200 bg-cream-50 px-2 py-1.5 text-xs"
                    >
                      {TRIGGER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={trg.matchMode}
                      onChange={(e) =>
                        setBotTriggers((prev) =>
                          prev.map((x) =>
                            x.id === trg.id
                              ? { ...x, matchMode: e.target.value as 'contains' | 'exact' }
                              : x
                          )
                        )
                      }
                      className="sm:col-span-2 rounded-lg border border-cream-200 bg-cream-50 px-2 py-1.5 text-xs"
                    >
                      <option value="contains">Contains</option>
                      <option value="exact">Exact</option>
                    </select>
                    <input
                      value={trg.keywords.join(', ')}
                      onChange={(e) =>
                        setBotTriggers((prev) =>
                          prev.map((x) =>
                            x.id === trg.id
                              ? {
                                  ...x,
                                  keywords: e.target.value
                                    .split(',')
                                    .map((k) => k.trim())
                                    .filter(Boolean),
                                }
                              : x
                          )
                        )
                      }
                      placeholder="Kata kunci (pisah koma)"
                      className="sm:col-span-5 rounded-lg border border-cream-200 bg-cream-50 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setBotTriggers((prev) => prev.filter((x) => x.id !== trg.id))
                      }
                      className="sm:col-span-1 rounded-lg bg-red-50 p-1.5 text-red-700 flex items-center justify-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="space-y-2 rounded-xl border border-cream-200 bg-cream-50/70 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cocoa-900">2. Actions (Tindakan)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setBotActions((prev) => [
                        ...prev,
                        { id: makeClientId('act'), type: 'send-text', value: '', label: '' },
                      ])
                    }
                    className="text-xs font-semibold text-caramel-600 hover:underline"
                  >
                    + Tambah Aksi
                  </button>
                </div>

                {botActions.map((act) => (
                  <div
                    key={act.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-cream-200 bg-white p-2.5"
                  >
                    <select
                      value={act.type}
                      onChange={(e) =>
                        setBotActions((prev) =>
                          prev.map((x) =>
                            x.id === act.id
                              ? { ...x, type: e.target.value as ChatbotActionType }
                              : x
                          )
                        )
                      }
                      className="sm:col-span-4 rounded-lg border border-cream-200 bg-cream-50 px-2 py-1.5 text-xs"
                    >
                      {ACTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={act.value}
                      onChange={(e) =>
                        setBotActions((prev) =>
                          prev.map((x) =>
                            x.id === act.id
                              ? { ...x, value: e.target.value, label: e.target.value }
                              : x
                          )
                        )
                      }
                      placeholder="Nilai aksi (teks, ID template/interaktif/label/agen, atau model AI)"
                      className="sm:col-span-7 rounded-lg border border-cream-200 bg-cream-50 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setBotActions((prev) => prev.filter((x) => x.id !== act.id))
                      }
                      className="sm:col-span-1 rounded-lg bg-red-50 p-1.5 text-red-700 flex items-center justify-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBotForm(false)}
                  className="rounded-xl border border-cream-200 px-3.5 py-2 text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-white"
                >
                  Simpan Flow Chatbot
                </button>
              </div>
            </form>
          )}

          {/* Chatbot List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {state.chatbots.map((bot) => (
              <div
                key={bot.id}
                className="rounded-2xl border border-cream-200 bg-white p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 text-caramel-500" />
                      <h3 className="text-sm font-bold text-cocoa-900">{bot.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          bot.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-cream-200 text-cocoa-700'
                        }`}
                      >
                        {bot.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-cocoa-600">
                      {bot.triggers.length} trigger · {bot.actions.length} aksi · {bot.channelIds.length}{' '}
                      saluran
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: bot.isActive ? 'Nonaktifkan Chatbot' : 'Aktifkan Chatbot',
                          message: `Ubah status flow "${bot.name}" menjadi ${
                            bot.isActive ? 'Nonaktif' : 'Aktif'
                          }?`,
                          confirmLabel: 'Ubah Status',
                          onConfirm: () =>
                            onSaveChatbot(
                              {
                                name: bot.name,
                                channelIds: bot.channelIds,
                                isActive: !bot.isActive,
                                triggers: bot.triggers,
                                actions: bot.actions,
                              },
                              bot.id
                            ),
                        })
                      }
                      className="rounded-lg border border-cream-200 p-1.5 text-cocoa-700 hover:bg-cream-100"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditChatbot(bot)}
                      className="rounded-lg border border-cream-200 p-1.5 text-cocoa-700 hover:bg-cream-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: 'Hapus Flow Chatbot',
                          message: `Hapus flow chatbot "${bot.name}"?`,
                          confirmLabel: 'Hapus Chatbot',
                          variant: 'danger',
                          onConfirm: () => onDeleteChatbot(bot.id),
                        })
                      }
                      className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {bot.triggers.map((t) => (
                    <span
                      key={t.id}
                      className="rounded-lg bg-cream-100 px-2 py-1 text-[11px] font-medium text-cocoa-800"
                    >
                      {t.type} ({t.matchMode}): {t.keywords.join(', ') || 'semua'}
                    </span>
                  ))}
                </div>

                <div className="space-y-1">
                  {bot.actions.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg bg-cream-50 px-2.5 py-1.5 text-[11px] text-cocoa-700 border border-cream-100"
                    >
                      <strong className="text-caramel-600">{a.type}:</strong> {a.label || a.value}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
