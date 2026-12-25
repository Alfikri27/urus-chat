'use client';

import React, { useState } from 'react';
import {
  Edit3,
  LayoutTemplate,
  ListChecks,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  AppDataState,
  ConfirmRequest,
  InteractiveTemplate,
  QuickReply,
  WaTemplate,
} from '@/lib/types';

interface TemplatesModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onSaveQuickReply: (payload: { alias: string; title: string; text: string }, id?: string) => Promise<void>;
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
  onCreateInteractive: (payload: Omit<InteractiveTemplate, 'id'>) => Promise<void>;
  onDeleteInteractive: (id: string) => Promise<void>;
}

export function TemplatesModule({
  state,
  onConfirm,
  onSaveQuickReply,
  onDeleteQuickReply,
  onCreateWaTemplate,
  onDeleteWaTemplate,
  onCreateInteractive,
  onDeleteInteractive,
}: TemplatesModuleProps) {
  const [subTab, setSubTab] = useState<'quick' | 'wa' | 'interactive'>('quick');

  // Quick Reply form
  const [editingQr, setEditingQr] = useState<QuickReply | null>(null);
  const [qrAlias, setQrAlias] = useState('');
  const [qrTitle, setQrTitle] = useState('');
  const [qrText, setQrText] = useState('');

  // WA Template form
  const [waName, setWaName] = useState('');
  const [waCat, setWaCat] = useState<WaTemplate['category']>('MARKETING');
  const [waHeader, setWaHeader] = useState('');
  const [waBody, setWaBody] = useState('');
  const [waFooter, setWaFooter] = useState('');

  // Interactive form
  const [intName, setIntName] = useState('');
  const [intKind, setIntKind] = useState<'button' | 'list'>('button');
  const [intTitle, setIntTitle] = useState('');
  const [intBody, setIntBody] = useState('');
  const [intFooter, setIntFooter] = useState('Urus Chat · Sidiq Roastery');
  const [intButtonsText, setIntButtonsText] = useState('Cek Katalog, Minta Invoice, Hubungi Admin');
  const [intButtonText, setIntButtonText] = useState('Lihat Pilihan');
  const [intSectionTitle, setIntSectionTitle] = useState('Pilihan Layanan');
  const [intRowsText, setIntRowsText] = useState(
    'Paket Retail | Mulai Rp95.000 per 250g\nPaket Reseller | Minimal 20 pcs diskon 30%'
  );

  function handleSubmitQr(e: React.FormEvent) {
    e.preventDefault();
    if (!qrAlias.trim() || !qrText.trim()) return;
    const normalizedAlias = qrAlias.trim().startsWith('/') ? qrAlias.trim() : `/${qrAlias.trim()}`;
    onConfirm({
      title: editingQr ? 'Simpan Perubahan Balasan Cepat' : 'Tambah Balasan Cepat',
      message: `${editingQr ? 'Perbarui' : 'Simpan'} shortcut "${normalizedAlias}"?`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        await onSaveQuickReply(
          { alias: normalizedAlias, title: qrTitle.trim() || normalizedAlias, text: qrText.trim() },
          editingQr?.id
        );
        setEditingQr(null);
        setQrAlias('');
        setQrTitle('');
        setQrText('');
      },
    });
  }

  function handleSubmitWaTpl(e: React.FormEvent) {
    e.preventDefault();
    if (!waName.trim() || !waBody.trim()) return;
    onConfirm({
      title: 'Ajukan Template WhatsApp API',
      message: `Buat template WA API "${waName.trim()}" dengan kategori ${waCat}?`,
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
        setWaFooter('');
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
      message: `Buat template pesan interaktif (${intKind}) "${payload.name}"?`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        await onCreateInteractive(payload);
        setIntName('');
        setIntTitle('');
        setIntBody('');
      },
    });
  }

  return (
    <div className="min-h-full w-full max-w-full overflow-x-hidden p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-cocoa-900">Template Pesan & Interaktif</h1>
        <p className="text-xs sm:text-sm text-cocoa-600">
          Kelola Balasan Cepat (/shortcut), Template WhatsApp API Meta beserta insight, dan Pesan Interaktif.
        </p>
      </div>

      {/* 3 Sub-Tabs ala SocialChat */}
      <div className="flex flex-wrap gap-2 border-b border-cream-200 pb-3">
        {[
          { key: 'quick' as const, label: 'Balasan Cepat', icon: Zap },
          { key: 'wa' as const, label: 'Template WhatsApp API', icon: LayoutTemplate },
          { key: 'interactive' as const, label: 'Pesan Interaktif', icon: ListChecks },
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

      {/* SUB-TAB A: BALASAN CEPAT */}
      {subTab === 'quick' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSubmitQr}
            className="lg:col-span-4 rounded-2xl border border-cream-200 bg-white p-4 space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold text-cocoa-900">
              {editingQr ? `Edit ${editingQr.alias}` : 'Tambah Balasan Cepat'}
            </h2>
            <input
              required
              value={qrAlias}
              onChange={(e) => setQrAlias(e.target.value)}
              placeholder="Alias (contoh: /promo)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              value={qrTitle}
              onChange={(e) => setQrTitle(e.target.value)}
              placeholder="Judul singkat"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={4}
              value={qrText}
              onChange={(e) => setQrText(e.target.value)}
              placeholder="Isi teks balasan cepat..."
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              {editingQr && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingQr(null);
                    setQrAlias('');
                    setQrTitle('');
                    setQrText('');
                  }}
                  className="flex-1 rounded-xl border border-cream-200 py-2 text-xs"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-cocoa-800 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingQr ? 'Simpan' : 'Tambah'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.quickReplies.map((qr) => (
              <div
                key={qr.id}
                className="rounded-2xl border border-cream-200 bg-white p-4 space-y-2 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded-lg bg-cocoa-800 px-2 py-0.5 text-xs font-bold text-cream-50">
                      {qr.alias}
                    </span>
                    <span className="truncate text-xs font-bold text-cocoa-900">{qr.title}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQr(qr);
                        setQrAlias(qr.alias);
                        setQrTitle(qr.title);
                        setQrText(qr.text);
                      }}
                      className="rounded-lg border border-cream-200 p-1 text-cocoa-700 hover:bg-cream-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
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
                      className="rounded-lg bg-red-50 p-1 text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-cocoa-700 leading-relaxed">{qr.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB B: TEMPLATE WHATSAPP API */}
      {subTab === 'wa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSubmitWaTpl}
            className="lg:col-span-4 rounded-2xl border border-cream-200 bg-white p-4 space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold text-cocoa-900">Buat Template WhatsApp API</h2>
            <input
              required
              value={waName}
              onChange={(e) => setWaName(e.target.value)}
              placeholder="Nama template (snake_case)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <select
              value={waCat}
              onChange={(e) => setWaCat(e.target.value as WaTemplate['category'])}
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            >
              <option value="MARKETING">MARKETING</option>
              <option value="UTILITY">UTILITY</option>
              <option value="AUTHENTICATION">AUTHENTICATION</option>
            </select>
            <input
              value={waHeader}
              onChange={(e) => setWaHeader(e.target.value)}
              placeholder="Header (opsional)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={4}
              value={waBody}
              onChange={(e) => setWaBody(e.target.value)}
              placeholder="Body pesan (gunakan {{1}}, {{2}} untuk variabel)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              value={waFooter}
              onChange={(e) => setWaFooter(e.target.value)}
              placeholder="Footer (opsional)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-cocoa-800 py-2.5 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              Simpan & Ajukan Template
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {state.waTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-2xl border border-cream-200 bg-white p-4 space-y-3 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cocoa-900">{tpl.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          tpl.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : tpl.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {tpl.status}
                      </span>
                      <span className="rounded bg-cream-100 px-2 py-0.5 text-[10px] font-semibold text-cocoa-700">
                        {tpl.category} · {tpl.language.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirm({
                        title: 'Hapus Template WA API',
                        message: `Hapus template "${tpl.name}"?`,
                        confirmLabel: 'Hapus',
                        variant: 'danger',
                        onConfirm: () => onDeleteWaTemplate(tpl.id),
                      })
                    }
                    className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-cream-200 bg-cream-50 p-3 space-y-1 text-xs">
                  {tpl.header && <div className="font-bold text-cocoa-900">{tpl.header}</div>}
                  <p className="text-cocoa-800 whitespace-pre-wrap">{tpl.body}</p>
                  {tpl.footer && <div className="text-[11px] text-cocoa-600">{tpl.footer}</div>}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Terkirim</div>
                    <div className="text-sm font-bold text-cocoa-900">{tpl.insights.sent}</div>
                  </div>
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Diterima</div>
                    <div className="text-sm font-bold text-cocoa-900">{tpl.insights.delivered}</div>
                  </div>
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Dibaca</div>
                    <div className="text-sm font-bold text-emerald-700">{tpl.insights.read}</div>
                  </div>
                  <div className="rounded-xl bg-cream-100/70 p-2">
                    <div className="text-[10px] text-cocoa-600">Diklik</div>
                    <div className="text-sm font-bold text-caramel-600">{tpl.insights.clicked}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB C: PESAN INTERAKTIF */}
      {subTab === 'interactive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSubmitInteractive}
            className="lg:col-span-5 rounded-2xl border border-cream-200 bg-white p-4 space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold text-cocoa-900">Buat Pesan Interaktif WhatsApp</h2>
            <input
              required
              value={intName}
              onChange={(e) => setIntName(e.target.value)}
              placeholder="Nama template interaktif"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              {(['button', 'list'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setIntKind(k)}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    intKind === k
                      ? 'bg-cocoa-800 text-cream-50'
                      : 'border border-cream-200 bg-cream-50 text-cocoa-700'
                  }`}
                >
                  {k === 'button' ? 'Tombol Balas (Maks 3)' : 'Daftar Menu (List)'}
                </button>
              ))}
            </div>
            <input
              value={intTitle}
              onChange={(e) => setIntTitle(e.target.value)}
              placeholder="Header / Judul pesan"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={intBody}
              onChange={(e) => setIntBody(e.target.value)}
              placeholder="Isi pesan utama..."
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              value={intFooter}
              onChange={(e) => setIntFooter(e.target.value)}
              placeholder="Footer"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />

            {intKind === 'button' ? (
              <div>
                <label className="block text-xs font-semibold text-cocoa-700 mb-1">
                  Label Tombol (pisah koma, maks 3)
                </label>
                <input
                  value={intButtonsText}
                  onChange={(e) => setIntButtonsText(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  value={intButtonText}
                  onChange={(e) => setIntButtonText(e.target.value)}
                  placeholder="Label tombol pembuka list (misal: Lihat Paket)"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
                <input
                  value={intSectionTitle}
                  onChange={(e) => setIntSectionTitle(e.target.value)}
                  placeholder="Judul Section"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
                <textarea
                  rows={3}
                  value={intRowsText}
                  onChange={(e) => setIntRowsText(e.target.value)}
                  placeholder="Satu baris per item: Judul | Deskripsi"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-cocoa-800 py-2.5 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              Simpan Pesan Interaktif
            </button>
          </form>

          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.interactiveMessages.map((im) => (
              <div
                key={im.id}
                className="rounded-2xl border border-cream-200 bg-cream-100/70 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-cocoa-900">{im.name}</h3>
                    <span className="text-[10px] font-semibold uppercase text-caramel-600">
                      Tipe: {im.kind}
                    </span>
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
                    className="rounded-lg bg-red-50 p-1 text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Preview visual bergaya WhatsApp */}
                <div className="rounded-2xl rounded-tl-sm border border-cream-200 bg-white p-3 shadow-xs space-y-2">
                  {im.title && <div className="text-xs font-bold text-cocoa-900">{im.title}</div>}
                  <p className="text-xs text-cocoa-800 leading-relaxed">{im.body}</p>
                  {im.footer && <div className="text-[10px] text-cocoa-600">{im.footer}</div>}

                  {im.kind === 'button' && im.buttons && (
                    <div className="border-t border-cream-200 pt-2 space-y-1.5">
                      {im.buttons.map((b) => (
                        <div
                          key={b.id}
                          className="rounded-lg border border-caramel-500/30 bg-cream-50 py-1.5 text-center text-xs font-semibold text-caramel-600"
                        >
                          {b.label}
                        </div>
                      ))}
                    </div>
                  )}

                  {im.kind === 'list' && im.sections && (
                    <div className="border-t border-cream-200 pt-2 space-y-2">
                      <div className="rounded-lg bg-cream-100 py-1.5 text-center text-xs font-semibold text-cocoa-800">
                        ☰ {im.buttonText || 'Pilih Menu'}
                      </div>
                      {im.sections.map((sec, idx) => (
                        <div key={idx} className="space-y-1 text-[11px]">
                          <div className="font-bold text-caramel-600">{sec.title}</div>
                          {sec.rows.map((r) => (
                            <div
                              key={r.id}
                              className="rounded-lg bg-cream-50 px-2 py-1 border border-cream-100"
                            >
                              <div className="font-semibold text-cocoa-900">{r.title}</div>
                              {r.description && (
                                <div className="text-[10px] text-cocoa-600">{r.description}</div>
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
  );
}
