'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  List,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { AppDataState, ConfirmRequest, QuickReply, WaTemplate } from '@/lib/types';

interface TemplatesModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onSaveQuickReply: (
    payload: { alias: string; title: string; text: string },
    id?: string
  ) => Promise<void>;
  onDeleteQuickReply: (id: string) => Promise<void>;
  onCreateWaTemplate: (payload: {
    name: string;
    category: WaTemplate['category'];
    language: string;
    header: string;
    body: string;
    footer: string;
  }) => Promise<void>;
  onDeleteWaTemplate: (id: string) => Promise<void>;
}

type WaApiTab = 'template' | 'billing' | 'status' | 'health';

export function TemplatesModule({
  state,
  onConfirm,
  onSaveQuickReply,
  onDeleteQuickReply,
  onCreateWaTemplate,
  onDeleteWaTemplate,
}: TemplatesModuleProps) {
  const [activeTab, setActiveTab] = useState<WaApiTab>('template');
  const [selectedWaChannelId, setSelectedWaChannelId] = useState<string>(
    state.channels.find((c) => c.type === 'whatsapp_api')?.id || state.channels[0]?.id || ''
  );
  const [selectedTplIds, setSelectedTplIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [showQuickReplies, setShowQuickReplies] = useState(false);

  // Create WA Template Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [waName, setWaName] = useState('');
  const [waCat, setWaCat] = useState<WaTemplate['category']>('MARKETING');
  const [waHeader, setWaHeader] = useState('');
  const [waBody, setWaBody] = useState('');
  const [waFooter, setWaFooter] = useState('Urus Chat Official');

  // Quick Reply Form
  const [editingQr, setEditingQr] = useState<QuickReply | null>(null);
  const [qrAlias, setQrAlias] = useState('');
  const [qrTitle, setQrTitle] = useState('');
  const [qrText, setQrText] = useState('');
  useBackLayer(showCreateModal, () => setShowCreateModal(false));
  useBackLayer(showQuickReplies, () => setShowQuickReplies(false));

  const waOfficialChannels = useMemo(
    () => state.channels.filter((c) => c.type === 'whatsapp_api' || c.type === 'whatsapp'),
    [state.channels]
  );

  const totalPages = Math.max(1, Math.ceil(state.waTemplates.length / pageSize));
  const paginatedTemplates = useMemo(() => {
    const start = (page - 1) * pageSize;
    return state.waTemplates.slice(start, start + pageSize);
  }, [state.waTemplates, page, pageSize]);

  function handleSubmitWaTpl(e: React.FormEvent) {
    e.preventDefault();
    if (!waName.trim() || !waBody.trim()) return;
    onConfirm({
      title: 'Buat Template WhatsApp API',
      message: `Ajukan template "${waName.trim()}" dengan kategori ${waCat}?`,
      confirmLabel: 'Buat Template',
      onConfirm: async () => {
        await onCreateWaTemplate({
          name: waName.trim(),
          category: waCat,
          language: 'id',
          header: waHeader.trim(),
          body: waBody.trim(),
          footer: waFooter.trim(),
        });
        setWaName('');
        setWaHeader('');
        setWaBody('');
        setShowCreateModal(false);
      },
    });
  }

  function handleSubmitQr(e: React.FormEvent) {
    e.preventDefault();
    if (!qrAlias.trim() || !qrText.trim()) return;
    const normalized = qrAlias.trim().startsWith('/') ? qrAlias.trim() : `/${qrAlias.trim()}`;
    onConfirm({
      title: editingQr ? 'Simpan Perubahan Balasan Cepat' : 'Tambah Balasan Cepat',
      message: `${editingQr ? 'Perbarui' : 'Simpan'} shortcut "${normalized}"?`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        await onSaveQuickReply(
          { alias: normalized, title: qrTitle.trim() || normalized, text: qrText.trim() },
          editingQr?.id
        );
        setEditingQr(null);
        setQrAlias('');
        setQrTitle('');
        setQrText('');
      },
    });
  }

  const waCred = state.channelCredentials.whatsappCloud;

  return (
    <div className="flex min-h-full w-full max-w-full flex-col bg-white p-4 sm:p-6 space-y-5 overflow-x-hidden">
      {/* HEADER TITLE PERSIS sc-06-wa-live.png */}
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-[#111827]">WhatsApp API</h1>
      </div>

      {/* 4 TAB GARIS BAWAH HIJAU (PERSIS sc-06-wa-live.png) */}
      <div className="flex items-center gap-6 overflow-x-auto border-b border-[#E5E7EB] no-scrollbar">
        {[
          { key: 'template' as const, label: 'Template Pesan' },
          { key: 'billing' as const, label: 'Billing & Tagihan' },
          { key: 'status' as const, label: 'Status Integrasi' },
          { key: 'health' as const, label: 'Health Status' },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`shrink-0 border-b-2 pb-3 text-xs sm:text-[13px] font-semibold transition-colors ${
                active
                  ? 'border-[#16A34A] text-[#16A34A]'
                  : 'border-transparent text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEMPLATE PESAN */}
      {activeTab === 'template' && (
        <div className="flex flex-1 flex-col space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-bold text-[#111827]">Template WhatsApp API</h2>
              <button
                type="button"
                onClick={() => setShowQuickReplies((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  showQuickReplies
                    ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
                }`}
              >
                <Zap className="h-3 w-3" />
                Balasan Cepat ({state.quickReplies.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedWaChannelId}
                onChange={(e) => setSelectedWaChannelId(e.target.value)}
                aria-label="Pilih WhatsApp Official"
                className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#374151] focus:border-[#16A34A] focus:outline-none"
              >
                <option value="">Pilih WhatsApp Official</option>
                {waOfficialChannels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.identifier})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#15803D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Manual
              </button>
            </div>
          </div>

          {/* Selection pill */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#111827]">
              <input
                type="checkbox"
                checked={
                  paginatedTemplates.length > 0 &&
                  selectedTplIds.length === paginatedTemplates.length
                }
                onChange={(e) =>
                  setSelectedTplIds(
                    e.target.checked ? paginatedTemplates.map((t) => t.id) : []
                  )
                }
                className="accent-[#16A34A]"
              />
              <span>Pilih {selectedTplIds.length} Template</span>
            </div>
          </div>

          {/* Table Template WA API */}
          {paginatedTemplates.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-[#E5E7EB] py-16 text-center">
              <List className="h-8 w-8 text-[#111827] mb-3" />
              <div className="text-sm font-bold text-[#111827]">Template WhatsApp Tidak Ada</div>
              <p className="mt-1 max-w-xs text-xs text-[#6B7280]">
                Klik tombol Buat Manual di kanan atas untuk menambahkan template WhatsApp API baru.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                    <tr>
                      <th className="w-10 px-4 py-3"></th>
                      <th className="px-4 py-3 font-semibold">Nama Template</th>
                      <th className="px-4 py-3 font-semibold">Kategori</th>
                      <th className="px-4 py-3 font-semibold">Isi Pesan</th>
                      <th className="px-4 py-3 font-semibold">Insight (Kirim/Baca/Klik)</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {paginatedTemplates.map((tpl) => (
                      <tr key={tpl.id} className="hover:bg-[#F9FAFB]">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedTplIds.includes(tpl.id)}
                            onChange={(e) =>
                              setSelectedTplIds((prev) =>
                                e.target.checked
                                  ? [...prev, tpl.id]
                                  : prev.filter((id) => id !== tpl.id)
                              )
                            }
                            className="accent-[#16A34A]"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-[#111827]">{tpl.name}</div>
                          <div className="text-[10px] text-[#6B7280]">Bahasa: {tpl.language.toUpperCase()}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-bold text-[#374151]">
                            {tpl.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          {tpl.header && (
                            <div className="font-semibold text-[#111827] truncate">{tpl.header}</div>
                          )}
                          <div className="truncate text-[#4B5563]" title={tpl.body}>
                            {tpl.body}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[#374151]">
                          <span className="font-semibold">{tpl.insights.sent}</span> /{' '}
                          <span className="font-semibold text-[#16A34A]">{tpl.insights.read}</span> /{' '}
                          <span className="font-semibold text-blue-600">{tpl.insights.clicked}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              tpl.status === 'APPROVED'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : tpl.status === 'PENDING'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {tpl.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onConfirm({
                                title: 'Hapus Template WhatsApp API',
                                message: `Hapus template "${tpl.name}" secara permanen?`,
                                confirmLabel: 'Hapus',
                                variant: 'danger',
                                onConfirm: () => onDeleteWaTemplate(tpl.id),
                              })
                            }
                            className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Optional Balasan Cepat drawer section */}
          {showQuickReplies && (
            <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4]/60 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#15803D]">
                  Balasan Cepat (/shortcut) — Digunakan langsung di Kotak Masuk
                </h3>
                <button
                  type="button"
                  onClick={() => setShowQuickReplies(false)}
                  className="text-xs text-[#6B7280] hover:text-[#111827]"
                >
                  Tutup
                </button>
              </div>
              <form onSubmit={handleSubmitQr} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  required
                  value={qrAlias}
                  onChange={(e) => setQrAlias(e.target.value)}
                  placeholder="Alias (misal: /ongkir)"
                  className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                />
                <input
                  value={qrTitle}
                  onChange={(e) => setQrTitle(e.target.value)}
                  placeholder="Judul singkat"
                  className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                />
                <input
                  required
                  value={qrText}
                  onChange={(e) => setQrText(e.target.value)}
                  placeholder="Teks balasan cepat..."
                  className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#16A34A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  {editingQr ? 'Simpan Perubahan' : '+ Tambah Shortcut'}
                </button>
              </form>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {state.quickReplies.map((qr) => (
                  <div key={qr.id} className="rounded-lg border border-[#E5E7EB] bg-white p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-[#16A34A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {qr.alias}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQr(qr);
                            setQrAlias(qr.alias);
                            setQrTitle(qr.title);
                            setQrText(qr.text);
                          }}
                          className="rounded p-1 text-[#4B5563] hover:bg-[#F3F4F6]"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onConfirm({
                              title: 'Hapus Balasan Cepat',
                              message: `Hapus balasan cepat "${qr.alias}"?`,
                              confirmLabel: 'Hapus',
                              variant: 'danger',
                              onConfirm: () => onDeleteQuickReply(qr.id),
                            })
                          }
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs font-bold text-[#111827]">{qr.title}</div>
                    <p className="line-clamp-2 text-[11px] text-[#6B7280]">{qr.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PAGINATION FOOTER PERSIS sc-06-wa-live.png */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#F3F4F6] text-xs text-[#6B7280]">
            <div>Showing {state.waTemplates.length}</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-[#F3F4F6] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A] text-xs font-bold text-white">
                {page}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-[#F3F4F6] disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded border border-[#E5E7EB] bg-white px-2 py-1 text-xs text-[#111827]"
              >
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
              </select>
              <span>entries</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BILLING & TAGIHAN */}
      {activeTab === 'billing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                <CreditCard className="h-4 w-4" />
                Saldo WhatsApp API
              </div>
              <div className="text-2xl font-extrabold text-[#111827]">Rp 1.250.000</div>
              <div className="text-[11px] text-[#4B5563]">Cukup untuk ± 3.100 percakapan marketing</div>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-1">
              <div className="text-xs font-semibold text-[#6B7280]">Pemakaian Bulan Ini</div>
              <div className="text-2xl font-extrabold text-[#111827]">Rp 342.500</div>
              <div className="text-[11px] text-[#6B7280]">892 percakapan (Utility + Marketing)</div>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-1">
              <div className="text-xs font-semibold text-[#6B7280]">Kuota Gratis Service</div>
              <div className="text-2xl font-extrabold text-[#16A34A]">814 / 1.000</div>
              <div className="text-[11px] text-[#6B7280]">Reset otomatis tanggal 1 setiap bulan</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STATUS INTEGRASI */}
      {activeTab === 'status' && (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4 max-w-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#16A34A]" />
              <div>
                <div className="text-sm font-bold text-[#111827]">WhatsApp Cloud API Official</div>
                <div className="text-xs text-[#6B7280]">
                  Nomor: {waCred.displayNumber || '+62 811-9000-3344'}
                </div>
              </div>
            </div>
            <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#15803D]">
              {waCred.enabled ? 'Terhubung' : 'Belum Aktif'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#F9FAFB] p-3">
              <div className="text-[#6B7280]">Phone Number ID</div>
              <div className="mt-1 font-mono font-semibold text-[#111827]">
                {waCred.phoneNumberId || '1092837465123'}
              </div>
            </div>
            <div className="rounded-lg bg-[#F9FAFB] p-3">
              <div className="text-[#6B7280]">WABA ID</div>
              <div className="mt-1 font-mono font-semibold text-[#111827]">
                {waCred.wabaId || '9988776655443'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: HEALTH STATUS */}
      {activeTab === 'health' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { title: 'Quality Rating', value: 'HIGH (Hijau)', desc: 'Reputasi nomor sangat baik di Meta.', icon: CheckCircle2 },
            { title: 'Webhook Latency', value: '124 ms', desc: 'Uptime 99.98% pada Worker Urus Chat.', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280]">
                  <Icon className="h-4 w-4 text-[#16A34A]" />
                  {item.title}
                </div>
                <div className="text-lg font-extrabold text-[#111827]">{item.value}</div>
                <div className="text-xs text-[#6B7280]">{item.desc}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL BUAT TEMPLATE MANUAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitWaTpl}
            className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">Buat Template WhatsApp API</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={waName}
              onChange={(e) => setWaName(e.target.value)}
              placeholder="Nama template (contoh: promo_akhir_tahun)"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            <select
              value={waCat}
              onChange={(e) => setWaCat(e.target.value as WaTemplate['category'])}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            >
              <option value="MARKETING">MARKETING</option>
              <option value="UTILITY">UTILITY</option>
              <option value="AUTHENTICATION">AUTHENTICATION</option>
            </select>
            <input
              value={waHeader}
              onChange={(e) => setWaHeader(e.target.value)}
              placeholder="Header (opsional)"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={4}
              value={waBody}
              onChange={(e) => setWaBody(e.target.value)}
              placeholder="Body pesan (gunakan {{1}}, {{2}} untuk variabel)"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 text-xs"
            />
            <input
              value={waFooter}
              onChange={(e) => setWaFooter(e.target.value)}
              placeholder="Footer (opsional)"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Simpan Template
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
