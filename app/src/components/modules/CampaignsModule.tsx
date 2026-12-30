'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import React, { useMemo, useState } from 'react';
import {
  Edit3,
  ListChecks,
  Megaphone,
  Play,
  Plus,
  Send,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppDataState,
  ChatAutomation,
  ConfirmRequest,
  InteractiveTemplate,
} from '@/lib/types';
import {
  channelBadgeMeta,
  computeBroadcastTargetCount,
  formatWibDateShort,
} from '@/lib/mock-data';

interface CampaignsModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onCreateCampaign: (payload: {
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
  }) => Promise<void>;
  onExecuteCampaign: (id: string, dryRun: boolean) => Promise<void>;
  onDeleteCampaign: (id: string) => Promise<void>;
  onSaveChatAutomation: (item: Omit<ChatAutomation, 'id'>, id?: string) => Promise<void>;
  onDeleteChatAutomation: (id: string) => Promise<void>;
  onCreateInteractive: (payload: Omit<InteractiveTemplate, 'id'>) => Promise<void>;
  onDeleteInteractive: (id: string) => Promise<void>;
}

export function CampaignsModule({
  state,
  onConfirm,
  onCreateCampaign,
  onExecuteCampaign,
  onDeleteCampaign,
  onSaveChatAutomation,
  onDeleteChatAutomation,
  onCreateInteractive,
  onDeleteInteractive,
}: CampaignsModuleProps) {
  const [subMenu, setSubMenu] = useState<'broadcast' | 'auto_msg' | 'interactive'>('broadcast');

  // Broadcast modal state
  const [showBcModal, setShowBcModal] = useState(false);
  const [bcTitle, setBcTitle] = useState('');
  const [bcChannelId, setBcChannelId] = useState(state.channels[0]?.id || '');
  const [bcTemplateId, setBcTemplateId] = useState(state.waTemplates[0]?.id || '');
  const [bcMessage, setBcMessage] = useState('');
  const [bcLabelIds, setBcLabelIds] = useState<string[]>([]);
  const [bcExcludeLabelIds, setBcExcludeLabelIds] = useState<string[]>([]);
  const [bcTime, setBcTime] = useState('');
  const [bcDelay, setBcDelay] = useState(5);
  const [bcDryRun, setBcDryRun] = useState(true);

  // Pesan Otomatis modal state
  const [showAutoModal, setShowAutoModal] = useState(false);
  const [editingAuto, setEditingAuto] = useState<ChatAutomation | null>(null);
  const [autoName, setAutoName] = useState('');
  const [autoChannelIds, setAutoChannelIds] = useState<string[]>(
    state.channels[0] ? [state.channels[0].id] : []
  );
  const [autoTrigger, setAutoTrigger] = useState('keyword');
  const [autoKeywords, setAutoKeywords] = useState('promo, diskon, katalog');
  const [autoText, setAutoText] = useState('Halo Kak! Ini info promo terbaru dari Urus Chat.');
  const [autoDelay, setAutoDelay] = useState(2);
  const [autoActive, setAutoActive] = useState(true);

  // Pesan Interaktif modal state
  const [showIntModal, setShowIntModal] = useState(false);
  useBackLayer(showBcModal, () => setShowBcModal(false));
  useBackLayer(showAutoModal, () => setShowAutoModal(false));
  useBackLayer(showIntModal, () => setShowIntModal(false));
  const [intName, setIntName] = useState('');
  const [intKind, setIntKind] = useState<'button' | 'list'>('button');
  const [intTitle, setIntTitle] = useState('');
  const [intBody, setIntBody] = useState('');
  const [intFooter, setIntFooter] = useState('Urus Chat Official');
  const [intButtonsText, setIntButtonsText] = useState('Lihat Katalog, Tanya Ongkir, Hubungi CS');
  const [intButtonText, setIntButtonText] = useState('Pilih Menu');
  const [intSectionTitle, setIntSectionTitle] = useState('Pilihan Layanan');
  const [intRowsText, setIntRowsText] = useState(
    'Paket Retail | Mulai Rp95.000\nPaket Reseller | Diskon hingga 30%'
  );

  const estimatedTarget = useMemo(
    () => computeBroadcastTargetCount(state.contacts, bcLabelIds, bcExcludeLabelIds),
    [state.contacts, bcLabelIds, bcExcludeLabelIds]
  );

  function submitBroadcast(action: 'draft' | 'send') {
    if (!bcTitle.trim() || !bcMessage.trim()) return;
    onConfirm({
      title: action === 'draft' ? 'Simpan Draft Broadcast' : 'Kirim / Jalankan Broadcast',
      message: `${
        action === 'draft'
          ? 'Simpan sebagai draft'
          : bcDryRun
          ? 'Jalankan simulasi (Dry Run)'
          : 'Kirim broadcast sekarang'
      } untuk "${bcTitle.trim()}" ke estimasi ${estimatedTarget} kontak?`,
      confirmLabel: action === 'draft' ? 'Simpan Draft' : bcDryRun ? 'Jalankan Simulasi' : 'Kirim Broadcast',
      onConfirm: async () => {
        await onCreateCampaign({
          title: bcTitle.trim(),
          channelId: bcChannelId,
          templateId: bcTemplateId,
          message: bcMessage.trim(),
          labelIds: bcLabelIds,
          excludeLabelIds: bcExcludeLabelIds,
          broadcastTime: bcTime,
          delaySeconds: bcDelay,
          dryRun: bcDryRun,
          action,
        });
        setBcTitle('');
        setBcMessage('');
        setShowBcModal(false);
      },
    });
  }

  function openAutoForm(item?: ChatAutomation) {
    if (item) {
      setEditingAuto(item);
      setAutoName(item.name);
      setAutoChannelIds(item.channelIds);
      setAutoTrigger(item.triggerType);
      setAutoKeywords(item.keywords.join(', '));
      setAutoText(item.messages[0]?.text || '');
      setAutoDelay(item.messages[0]?.delaySeconds || 2);
      setAutoActive(item.isActive);
    } else {
      setEditingAuto(null);
      setAutoName('');
      setAutoChannelIds(state.channels[0] ? [state.channels[0].id] : []);
      setAutoTrigger('keyword');
      setAutoKeywords('harga, katalog');
      setAutoText('Halo Kak! Terima kasih telah menghubungi kami.');
      setAutoDelay(2);
      setAutoActive(true);
    }
    setShowAutoModal(true);
  }

  function handleSubmitAuto(e: React.FormEvent) {
    e.preventDefault();
    if (!autoName.trim() || !autoText.trim()) return;
    const payload: Omit<ChatAutomation, 'id'> = {
      name: autoName.trim(),
      channelIds: autoChannelIds.length ? autoChannelIds : [state.channels[0]?.id || 'ch-wa-1'],
      triggerType: autoTrigger,
      keywords: autoKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
      isActive: autoActive,
      messages: [
        {
          id: `am-${Date.now()}`,
          delaySeconds: Math.max(0, autoDelay),
          text: autoText.trim(),
        },
      ],
    };
    onConfirm({
      title: editingAuto ? 'Simpan Perubahan Pesan Otomatis' : 'Tambah Pesan Otomatis',
      message: `${editingAuto ? 'Perbarui' : 'Simpan'} aturan Pesan Otomatis "${payload.name}"?`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        await onSaveChatAutomation(payload, editingAuto?.id);
        setShowAutoModal(false);
      },
    });
  }

  function handleSubmitInteractive(e: React.FormEvent) {
    e.preventDefault();
    if (!intName.trim() || !intBody.trim()) return;
    const payload: Omit<InteractiveTemplate, 'id'> =
      intKind === 'button'
        ? {
            name: intName.trim(),
            kind: 'button',
            title: intTitle.trim(),
            body: intBody.trim(),
            footer: intFooter.trim(),
            buttons: intButtonsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 3)
              .map((label, i) => ({ id: `btn-${i + 1}`, label })),
          }
        : {
            name: intName.trim(),
            kind: 'list',
            title: intTitle.trim(),
            body: intBody.trim(),
            footer: intFooter.trim(),
            buttonText: intButtonText.trim() || 'Pilih Menu',
            sections: [
              {
                title: intSectionTitle.trim() || 'Menu',
                rows: intRowsText
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .filter(Boolean)
                  .map((line, i) => {
                    const [t, d] = line.split('|').map((p) => p.trim());
                    return { id: `row-${i + 1}`, title: t || `Item ${i + 1}`, description: d || '' };
                  }),
              },
            ],
          };

    onConfirm({
      title: 'Simpan Pesan Interaktif',
      message: `Simpan pesan interaktif "${payload.name}" (${intKind})?`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        await onCreateInteractive(payload);
        setIntName('');
        setIntTitle('');
        setIntBody('');
        setShowIntModal(false);
      },
    });
  }

  return (
    <div className="flex min-h-full w-full max-w-full flex-col md:flex-row bg-[#F3F4F6]">
      {/* SUB-SIDEBAR PERSIS KAMPANYE SOCIALCHAT (07-broadcast.png) */}
      <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-white">
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-xs font-bold text-[#16A34A]">Kampanye</h2>
        </div>
        <nav className="flex md:flex-col gap-1 overflow-x-auto px-3 pb-3 md:pb-6 no-scrollbar" aria-label="Menu Kampanye">
          {[
            { key: 'broadcast' as const, label: 'Broadcast' },
            { key: 'auto_msg' as const, label: 'Pesan Otomatis' },
            { key: 'interactive' as const, label: 'Pesan Interaktif' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSubMenu(item.key)}
              className={`shrink-0 rounded-lg px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${
                subMenu === item.key
                  ? 'bg-[#F3F4F6] font-bold text-[#111827]'
                  : 'font-medium text-[#374151] hover:bg-[#F9FAFB]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* MAIN AREA */}
      <div className="min-w-0 flex-1 bg-white p-4 sm:p-6">
        {/* 1. BROADCAST */}
        {subMenu === 'broadcast' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">Broadcast</h1>
                <p className="text-xs text-[#6B7280]">
                  Kirim pesan massal terjadwal atau simulasi dengan segmentasi label pelanggan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBcModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#15803D]"
              >
                <Plus className="h-4 w-4" />
                Buat Broadcast
              </button>
            </div>

            {state.campaigns.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5E7EB] py-20 text-center">
                <Megaphone className="h-10 w-10 text-[#9CA3AF] mb-3" />
                <h3 className="text-sm font-bold text-[#111827]">Belum ada broadcast</h3>
                <p className="mt-1 text-xs text-[#6B7280] max-w-xs">
                  Silahkan buat broadcast dengan cara klik tombol dibawah
                </p>
                <button
                  type="button"
                  onClick={() => setShowBcModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <Plus className="h-4 w-4" />
                  Buat Broadcast
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-xs">
                    <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Judul Broadcast</th>
                        <th className="px-4 py-3 font-semibold">Channel</th>
                        <th className="px-4 py-3 font-semibold">Target</th>
                        <th className="px-4 py-3 font-semibold">Terkirim / Dibaca</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Dibuat</th>
                        <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {state.campaigns.map((cmp) => {
                        const ch = state.channels.find((c) => c.id === cmp.channelId);
                        const meta = ch ? channelBadgeMeta(ch.type) : null;
                        return (
                          <tr key={cmp.id} className="hover:bg-[#F9FAFB]">
                            <td className="px-4 py-3">
                              <div className="font-bold text-[#111827]">{cmp.title}</div>
                              <div className="max-w-xs truncate text-[11px] text-[#6B7280]">
                                {cmp.message}
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {meta && ch ? (
                                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${meta.bg} ${meta.text}`}>
                                  {ch.name}
                                </span>
                              ) : (
                                '-'
                              )}
                            </td>
                            <td className="px-4 py-3 font-semibold text-[#111827]">
                              {cmp.stats.totalTarget} kontak
                            </td>
                            <td className="px-4 py-3 text-[#374151]">
                              {cmp.stats.sentCount} terkirim · {cmp.stats.readCount} dibaca
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  cmp.status === 'sent'
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : cmp.status === 'simulated'
                                    ? 'bg-blue-50 text-blue-700'
                                    : cmp.status === 'pending'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-[#F3F4F6] text-[#4B5563]'
                                }`}
                              >
                                {cmp.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[#6B7280] whitespace-nowrap">
                              {formatWibDateShort(cmp.createdAt)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title="Jalankan Simulasi"
                                  onClick={() =>
                                    onConfirm({
                                      title: 'Jalankan Simulasi Broadcast',
                                      message: `Uji simulasi pengiriman broadcast "${cmp.title}" tanpa mengirim pesan asli?`,
                                      confirmLabel: 'Jalankan Simulasi',
                                      onConfirm: () => onExecuteCampaign(cmp.id, true),
                                    })
                                  }
                                  className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#374151] hover:bg-[#F3F4F6]"
                                >
                                  <Play className="h-3 w-3 inline mr-1" />
                                  Simulasi
                                </button>
                                <button
                                  type="button"
                                  title="Kirim Broadcast"
                                  onClick={() =>
                                    onConfirm({
                                      title: 'Kirim Broadcast Sekarang',
                                      message: `Kirim broadcast "${cmp.title}" ke ${cmp.stats.totalTarget} kontak target sekarang?`,
                                      confirmLabel: 'Kirim Sekarang',
                                      onConfirm: () => onExecuteCampaign(cmp.id, false),
                                    })
                                  }
                                  className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#15803D]"
                                >
                                  <Send className="h-3 w-3 inline mr-1" />
                                  Kirim
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onConfirm({
                                      title: 'Hapus Broadcast',
                                      message: `Hapus kampanye broadcast "${cmp.title}"?`,
                                      confirmLabel: 'Hapus',
                                      variant: 'danger',
                                      onConfirm: () => onDeleteCampaign(cmp.id),
                                    })
                                  }
                                  className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. PESAN OTOMATIS */}
        {subMenu === 'auto_msg' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">Pesan Otomatis</h1>
                <p className="text-xs text-[#6B7280]">
                  Atur balasan berurutan otomatis berdasarkan kata kunci atau peristiwa pelanggan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAutoForm()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Plus className="h-4 w-4" />
                Buat Pesan Otomatis
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.chatAutomations.map((auto) => (
                <div
                  key={auto.id}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-3 hover:border-[#16A34A]/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D]">
                        <Zap className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#111827]">{auto.name}</div>
                        <div className="text-[11px] text-[#6B7280]">
                          Trigger: {auto.triggerType} · Kata kunci: {auto.keywords.join(', ') || '-'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        auto.isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F3F4F6] text-[#6B7280]'
                      }`}
                    >
                      {auto.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <div className="space-y-1.5 rounded-lg bg-[#F9FAFB] p-3 text-xs text-[#374151]">
                    {auto.messages.map((m, idx) => (
                      <div key={m.id}>
                        <span className="font-bold text-[#16A34A]">
                          Pesan #{idx + 1} (delay {m.delaySeconds}d):
                        </span>{' '}
                        {m.text}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => openAutoForm(auto)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: 'Hapus Pesan Otomatis',
                          message: `Hapus aturan Pesan Otomatis "${auto.name}"?`,
                          confirmLabel: 'Hapus',
                          variant: 'danger',
                          onConfirm: () => onDeleteChatAutomation(auto.id),
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. PESAN INTERAKTIF */}
        {subMenu === 'interactive' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">Pesan Interaktif</h1>
                <p className="text-xs text-[#6B7280]">
                  Buat template tombol balas cepat (Reply Buttons) dan daftar menu (Interactive List) untuk WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIntModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Plus className="h-4 w-4" />
                Buat Pesan Interaktif
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {state.interactiveMessages.map((im) => (
                <div
                  key={im.id}
                  className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ListChecks className="h-4 w-4 shrink-0 text-[#16A34A]" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[#111827]">{im.name}</div>
                        <div className="text-[10px] font-semibold uppercase text-[#16A34A]">
                          {im.kind === 'button' ? 'Reply Buttons' : 'List Menu'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: 'Hapus Pesan Interaktif',
                          message: `Hapus pesan interaktif "${im.name}"?`,
                          confirmLabel: 'Hapus',
                          variant: 'danger',
                          onConfirm: () => onDeleteInteractive(im.id),
                        })
                      }
                      className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Preview Bubble */}
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 space-y-2 text-xs">
                    {im.title && <div className="font-bold text-[#111827]">{im.title}</div>}
                    <p className="text-[#374151] leading-relaxed">{im.body}</p>
                    {im.footer && <div className="text-[10px] text-[#9CA3AF]">{im.footer}</div>}
                    {im.kind === 'button' && im.buttons && (
                      <div className="border-t border-[#E5E7EB] pt-2 space-y-1">
                        {im.buttons.map((b) => (
                          <div
                            key={b.id}
                            className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] py-1.5 text-center text-[11px] font-semibold text-[#15803D]"
                          >
                            {b.label}
                          </div>
                        ))}
                      </div>
                    )}
                    {im.kind === 'list' && im.sections && (
                      <div className="border-t border-[#E5E7EB] pt-2 space-y-1.5">
                        <div className="rounded-lg bg-[#F3F4F6] py-1.5 text-center text-[11px] font-semibold text-[#111827]">
                          ☰ {im.buttonText || 'Pilih Menu'}
                        </div>
                        {im.sections.map((sec, idx) => (
                          <div key={idx} className="space-y-1 text-[11px]">
                            <div className="font-bold text-[#16A34A]">{sec.title}</div>
                            {sec.rows.map((r) => (
                              <div key={r.id} className="rounded bg-[#F9FAFB] px-2 py-1">
                                <div className="font-semibold text-[#111827]">{r.title}</div>
                                {r.description && (
                                  <div className="text-[10px] text-[#6B7280]">{r.description}</div>
                                )}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MODAL BUAT BROADCAST */}
      {showBcModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">Buat Broadcast Baru</h3>
              <button
                type="button"
                onClick={() => setShowBcModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Judul Kampanye *</label>
              <input
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                placeholder="Contoh: Promo Akhir Tahun Hampers Kopi"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Channel Pengirim</label>
                <select
                  value={bcChannelId}
                  onChange={(e) => setBcChannelId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                >
                  {state.channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Template WA (Opsional)</label>
                <select
                  value={bcTemplateId}
                  onChange={(e) => {
                    setBcTemplateId(e.target.value);
                    const tpl = state.waTemplates.find((t) => t.id === e.target.value);
                    if (tpl && !bcMessage) setBcMessage(tpl.body);
                  }}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                >
                  <option value="">Pesan Manual</option>
                  {state.waTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Sertakan Label (Include)</label>
              <div className="flex flex-wrap gap-1.5">
                {state.labels.map((l) => {
                  const active = bcLabelIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setBcLabelIds((prev) =>
                          active ? prev.filter((id) => id !== l.id) : [...prev, l.id]
                        )
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                        active
                          ? 'border-transparent bg-[#16A34A] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                      }`}
                    >
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Kecualikan Label (Exclude)</label>
              <div className="flex flex-wrap gap-1.5">
                {state.labels.map((l) => {
                  const active = bcExcludeLabelIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setBcExcludeLabelIds((prev) =>
                          active ? prev.filter((id) => id !== l.id) : [...prev, l.id]
                        )
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                        active
                          ? 'border-transparent bg-red-600 text-white'
                          : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                      }`}
                    >
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 text-xs font-semibold text-[#15803D]">
              Estimasi Target Penerima: {estimatedTarget} kontak
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Isi Pesan Broadcast *</label>
              <textarea
                rows={4}
                value={bcMessage}
                onChange={(e) => setBcMessage(e.target.value)}
                placeholder="Tulis isi pesan broadcast Anda..."
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Jadwal Kirim (Opsional)</label>
                <input
                  type="datetime-local"
                  value={bcTime}
                  onChange={(e) => setBcTime(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Jeda Antar Pesan (Detik)</label>
                <input
                  type="number"
                  min={1}
                  value={bcDelay}
                  onChange={(e) => setBcDelay(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={bcDryRun}
                onChange={(e) => setBcDryRun(e.target.checked)}
                className="accent-[#16A34A]"
              />
              Mode Simulasi Aman (Dry Run)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => submitBroadcast('draft')}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
              >
                Simpan Draft
              </button>
              <button
                type="button"
                onClick={() => submitBroadcast('send')}
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                {bcDryRun ? 'Jalankan Simulasi' : 'Kirim Broadcast'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PESAN OTOMATIS */}
      {showAutoModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitAuto}
            className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">
                {editingAuto ? 'Edit Pesan Otomatis' : 'Buat Pesan Otomatis'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAutoModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={autoName}
              onChange={(e) => setAutoName(e.target.value)}
              placeholder="Nama aturan pesan otomatis"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            <input
              value={autoKeywords}
              onChange={(e) => setAutoKeywords(e.target.value)}
              placeholder="Kata kunci pemicu (pisah koma)"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={autoText}
              onChange={(e) => setAutoText(e.target.value)}
              placeholder="Isi pesan balasan otomatis..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 text-xs"
            />
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={autoActive}
                  onChange={(e) => setAutoActive(e.target.checked)}
                  className="accent-[#16A34A]"
                />
                Aktif
              </label>
              <div className="flex items-center gap-1.5 text-xs">
                <span>Delay (detik):</span>
                <input
                  type="number"
                  min={0}
                  value={autoDelay}
                  onChange={(e) => setAutoDelay(Number(e.target.value))}
                  className="w-16 rounded border border-[#E5E7EB] px-2 py-1 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAutoModal(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PESAN INTERAKTIF */}
      {showIntModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitInteractive}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">Buat Pesan Interaktif</h3>
              <button
                type="button"
                onClick={() => setShowIntModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={intName}
              onChange={(e) => setIntName(e.target.value)}
              placeholder="Nama template interaktif"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              {(['button', 'list'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setIntKind(k)}
                  className={`rounded-lg py-2 text-xs font-semibold ${
                    intKind === k
                      ? 'bg-[#16A34A] text-white'
                      : 'border border-[#E5E7EB] bg-[#F9FAFB] text-[#374151]'
                  }`}
                >
                  {k === 'button' ? 'Reply Buttons (Maks 3)' : 'List Menu'}
                </button>
              ))}
            </div>
            <input
              value={intTitle}
              onChange={(e) => setIntTitle(e.target.value)}
              placeholder="Judul Header"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={intBody}
              onChange={(e) => setIntBody(e.target.value)}
              placeholder="Isi pesan utama..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 text-xs"
            />
            <input
              value={intFooter}
              onChange={(e) => setIntFooter(e.target.value)}
              placeholder="Footer"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            {intKind === 'button' ? (
              <input
                value={intButtonsText}
                onChange={(e) => setIntButtonsText(e.target.value)}
                placeholder="Tombol (pisah koma, maks 3)"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            ) : (
              <div className="space-y-2">
                <input
                  value={intButtonText}
                  onChange={(e) => setIntButtonText(e.target.value)}
                  placeholder="Label tombol menu"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  value={intSectionTitle}
                  onChange={(e) => setIntSectionTitle(e.target.value)}
                  placeholder="Judul section"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <textarea
                  rows={3}
                  value={intRowsText}
                  onChange={(e) => setIntRowsText(e.target.value)}
                  placeholder="Judul | Deskripsi (per baris)"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2 text-xs"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowIntModal(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
