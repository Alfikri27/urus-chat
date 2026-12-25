'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Megaphone,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AppDataState, ConfirmRequest } from '@/lib/types';
import { computeBroadcastTargetCount } from '@/lib/mock-data';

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
}

export function CampaignsModule({
  state,
  onConfirm,
  onCreateCampaign,
  onExecuteCampaign,
  onDeleteCampaign,
}: CampaignsModuleProps) {
  const [title, setTitle] = useState('');
  const [channelId, setChannelId] = useState(state.channels[1]?.id || state.channels[0]?.id || 'ch-wa-api');
  const [templateId, setTemplateId] = useState('');
  const [message, setMessage] = useState('');
  const [labelIds, setLabelIds] = useState<string[]>(['lbl-vip']);
  const [excludeLabelIds, setExcludeLabelIds] = useState<string[]>(['lbl-complaint']);
  const [broadcastTime, setBroadcastTime] = useState('2026-12-27 09:30 WIB');
  const [delaySeconds, setDelaySeconds] = useState(10);
  const [dryRun, setDryRun] = useState(true);

  const estimatedTargets = useMemo(
    () => computeBroadcastTargetCount(state.contacts, labelIds, excludeLabelIds),
    [state.contacts, labelIds, excludeLabelIds]
  );

  function toggleList(list: string[], setList: (v: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  function handleLoadTemplate(tid: string) {
    setTemplateId(tid);
    const found = state.waTemplates.find((t) => t.id === tid);
    if (found) {
      setMessage([found.header, found.body, found.footer].filter(Boolean).join('\n'));
    }
  }

  function handleSubmit(action: 'draft' | 'send') {
    if (!title.trim() || !message.trim()) return;
    onConfirm({
      title:
        action === 'draft'
          ? 'Simpan Draft Kampanye'
          : dryRun
          ? 'Jalankan Simulasi Broadcast (Dry Run)'
          : 'Jadwalkan / Kirim Kampanye Broadcast',
      message:
        action === 'draft'
          ? `Simpan kampanye "${title.trim()}" sebagai draft?`
          : `Kirim kampanye "${title.trim()}" ke estimasi ${estimatedTargets} kontak (${
              dryRun ? 'Mode Simulasi AMAN - tidak mengirim pesan nyata' : 'Mode Kirim Aktif'
            }) dengan jeda ${delaySeconds} detik?`,
      confirmLabel: action === 'draft' ? 'Simpan Draft' : dryRun ? 'Jalankan Simulasi' : 'Jadwalkan / Kirim',
      onConfirm: async () => {
        await onCreateCampaign({
          title: title.trim(),
          channelId,
          templateId,
          message: message.trim(),
          labelIds,
          excludeLabelIds,
          broadcastTime: broadcastTime.trim() || 'Segera (WIB)',
          delaySeconds: Math.max(1, Number(delaySeconds) || 8),
          dryRun,
          action,
        });
        setTitle('');
        setMessage('');
        setTemplateId('');
      },
    });
  }

  return (
    <div className="min-h-full w-full max-w-full overflow-x-hidden p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-cocoa-900">Kampanye Broadcast & Siaran Terjadwal</h1>
        <p className="text-xs sm:text-sm text-cocoa-600">
          Kirim pesan siaran tersegmen berdasarkan label dengan jeda aman dan Mode Simulasi bawaan.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Form Buat Kampanye */}
        <div className="xl:col-span-5 rounded-2xl border border-cream-200 bg-white p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cocoa-800 text-cream-50">
              <Plus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-cocoa-900">Buat Kampanye Baru</h2>
              <p className="text-[11px] text-cocoa-600">
                Estimasi penerima saat ini: <strong>{estimatedTargets} kontak</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                Judul Kampanye
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Promo Hampers Tahun Baru 2027"
                className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-cocoa-800 mb-1">Saluran</label>
                <select
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                >
                  {state.channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                  Muat dari Template WA
                </label>
                <select
                  value={templateId}
                  onChange={(e) => handleLoadTemplate(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                >
                  <option value="">-- Tulis Manual --</option>
                  {state.waTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                Isi Pesan Broadcast
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Halo {{nama}}, nikmati penawaran spesial dari Sidiq Roastery..."
                className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-cocoa-800 mb-1.5">
                Label Penerima (Include)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {state.labels.map((lbl) => {
                  const on = labelIds.includes(lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleList(labelIds, setLabelIds, lbl.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        on
                          ? 'text-white'
                          : 'border border-cream-200 bg-cream-50 text-cocoa-700'
                      }`}
                      style={on ? { backgroundColor: lbl.color } : undefined}
                    >
                      {on ? '✓ ' : '+ '}
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-cocoa-800 mb-1.5">
                Kecualikan Label (Exclude)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {state.labels.map((lbl) => {
                  const on = excludeLabelIds.includes(lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleList(excludeLabelIds, setExcludeLabelIds, lbl.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        on
                          ? 'bg-red-700 text-white'
                          : 'border border-cream-200 bg-cream-50 text-cocoa-700'
                      }`}
                    >
                      {on ? '✕ ' : ''}
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                  Jadwal Kirim (WIB)
                </label>
                <input
                  value={broadcastTime}
                  onChange={(e) => setBroadcastTime(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-cocoa-800 mb-1">
                  Jeda Aman Antar Pesan (detik)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={delaySeconds}
                  onChange={(e) => setDelaySeconds(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-sand-300 bg-cream-100/70 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={dryRun}
                onChange={(e) => setDryRun(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-cocoa-800"
              />
              <div className="text-xs">
                <div className="font-bold text-cocoa-900 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  Mode Simulasi (Dry Run — Disarankan)
                </div>
                <p className="text-[11px] text-cocoa-600">
                  Menghitung penerima & menguji alur siaran dengan aman tanpa mengirim pesan keluar nyata.
                </p>
              </div>
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={!title.trim() || !message.trim()}
                onClick={() => handleSubmit('draft')}
                className="flex-1 rounded-xl border border-cream-200 bg-cream-50 py-2.5 text-xs font-semibold text-cocoa-800 hover:bg-cream-100 disabled:opacity-40"
              >
                Simpan Draft
              </button>
              <button
                type="button"
                disabled={!title.trim() || !message.trim()}
                onClick={() => handleSubmit('send')}
                className="flex-1 rounded-xl bg-cocoa-800 py-2.5 text-xs font-semibold text-cream-50 hover:bg-cocoa-900 disabled:opacity-40"
              >
                {dryRun ? 'Simulasi Kirim' : 'Jadwalkan / Kirim'}
              </button>
            </div>
          </div>
        </div>

        {/* Daftar Kampanye */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cocoa-900">
              Riwayat & Antrean Kampanye ({state.campaigns.length})
            </h2>
          </div>

          {state.campaigns.map((cmp) => {
            const ch = state.channels.find((c) => c.id === cmp.channelId);
            return (
              <div
                key={cmp.id}
                className="rounded-2xl border border-cream-200 bg-white p-4 space-y-3 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Megaphone className="h-4 w-4 text-caramel-500 shrink-0" />
                      <h3 className="text-sm font-bold text-cocoa-900">{cmp.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          cmp.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-800'
                            : cmp.status === 'simulated'
                            ? 'bg-amber-100 text-amber-800'
                            : cmp.status === 'pending'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-cream-200 text-cocoa-800'
                        }`}
                      >
                        {cmp.status === 'pending'
                          ? 'Terjadwal'
                          : cmp.status === 'simulated'
                          ? 'Simulasi'
                          : cmp.status === 'sent'
                          ? 'Terkirim'
                          : 'Draft'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-cocoa-600">
                      <span>Saluran: {ch?.name || cmp.channelId}</span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {cmp.broadcastTime}
                      </span>
                      <span>Jeda: {cmp.delaySeconds} dtk</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(cmp.status === 'draft' || cmp.status === 'pending') && (
                      <button
                        type="button"
                        onClick={() =>
                          onConfirm({
                            title: 'Jalankan Kampanye Sekarang',
                            message: `Jalankan kampanye "${cmp.title}" dalam mode ${
                              cmp.dryRun ? 'Simulasi (Dry Run)' : 'Kirim Aktif'
                            }?`,
                            confirmLabel: 'Jalankan',
                            onConfirm: () => onExecuteCampaign(cmp.id, cmp.dryRun),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-caramel-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-caramel-600"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Jalankan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: 'Hapus Kampanye',
                          message: `Hapus kampanye "${cmp.title}" dari riwayat?`,
                          confirmLabel: 'Hapus',
                          variant: 'danger',
                          onConfirm: () => onDeleteCampaign(cmp.id),
                        })
                      }
                      className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                      aria-label="Hapus kampanye"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="rounded-xl bg-cream-50 p-3 text-xs text-cocoa-800 whitespace-pre-wrap">
                  {cmp.message}
                </p>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Target</div>
                    <div className="text-sm font-bold text-cocoa-900">{cmp.stats.totalTarget}</div>
                  </div>
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Terkirim</div>
                    <div className="text-sm font-bold text-cocoa-900">{cmp.stats.sentCount}</div>
                  </div>
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Diterima</div>
                    <div className="text-sm font-bold text-emerald-700">{cmp.stats.deliveredCount}</div>
                  </div>
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Dibaca</div>
                    <div className="text-sm font-bold text-caramel-600">{cmp.stats.readCount}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
