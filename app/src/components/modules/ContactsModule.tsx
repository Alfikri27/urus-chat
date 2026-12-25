'use client';

import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type { AppDataState, ConfirmRequest, Contact } from '@/lib/types';
import {
  buildContactsCsv,
  channelBadgeMeta,
  formatWibDateShort,
} from '@/lib/mock-data';

interface ContactsModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onCreateContact: (payload: {
    name: string;
    phone: string;
    email: string;
    channelId: string;
    labelIds: string[];
    notes: string;
  }) => Promise<void>;
  onUpdateContact: (
    id: string,
    patch: {
      name: string;
      phone: string;
      email: string;
      channelId: string;
      labelIds: string[];
      notes: string;
    }
  ) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
  onImportCsv: (csvText: string) => Promise<number>;
  onCreateLabel: (payload: { name: string; color: string }) => Promise<void>;
  onUpdateLabel: (id: string, patch: { name: string; color: string }) => Promise<void>;
  onDeleteLabel: (id: string) => Promise<void>;
}

const LABEL_COLORS = ['#A66E43', '#6D4C41', '#3E2723', '#D97706', '#047857', '#1D4ED8', '#B91C1C'];

export function ContactsModule({
  state,
  onConfirm,
  onCreateContact,
  onUpdateContact,
  onDeleteContact,
  onImportCsv,
  onCreateLabel,
  onUpdateLabel,
  onDeleteLabel,
}: ContactsModuleProps) {
  const [q, setQ] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [labelFilter, setLabelFilter] = useState('');

  // Contact form
  const [showForm, setShowForm] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [channelId, setChannelId] = useState(state.channels[0]?.id || 'ch-wa-1');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  // Label master panel
  const [showLabelsPanel, setShowLabelsPanel] = useState(false);
  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState(LABEL_COLORS[0]);
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);

  // CSV Import modal/area
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [csvText, setCsvText] = useState(
    'Nama,Telepon,Email,Saluran,Label,Catatan\nRina Melati,+62 812-7766-5544,rina@melati.id,whatsapp,VIP,Minat paket hampers 25 box'
  );
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const filteredContacts = useMemo(() => {
    const query = q.trim().toLowerCase();
    return state.contacts.filter((c) => {
      if (channelFilter && c.channelId !== channelFilter && c.channelType !== channelFilter) {
        return false;
      }
      if (labelFilter && !c.labelIds.includes(labelFilter)) return false;
      if (query) {
        const hay = `${c.name} ${c.phone} ${c.email} ${c.notes}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [state.contacts, q, channelFilter, labelFilter]);

  function openAddContact() {
    setEditingContact(null);
    setName('');
    setPhone('');
    setEmail('');
    setChannelId(state.channels[0]?.id || 'ch-wa-1');
    setSelectedLabels([]);
    setNotes('');
    setShowForm(true);
  }

  function openEditContact(c: Contact) {
    setEditingContact(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email);
    setChannelId(c.channelId);
    setSelectedLabels(c.labelIds);
    setNotes(c.notes);
    setShowForm(true);
  }

  function handleSubmitContact(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      channelId,
      labelIds: selectedLabels,
      notes: notes.trim(),
    };
    onConfirm({
      title: editingContact ? 'Simpan Perubahan Kontak' : 'Tambah Kontak Baru',
      message: editingContact
        ? `Simpan perubahan data kontak "${payload.name}"?`
        : `Tambahkan kontak baru "${payload.name}" (${payload.phone || 'tanpa nomor'})?`,
      confirmLabel: editingContact ? 'Simpan Perubahan' : 'Tambah Kontak',
      onConfirm: async () => {
        if (editingContact) {
          await onUpdateContact(editingContact.id, payload);
        } else {
          await onCreateContact(payload);
        }
        setShowForm(false);
        setEditingContact(null);
      },
    });
  }

  function handleExportCsv() {
    const csv = buildContactsCsv(filteredContacts, state.labels);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'urus-chat-kontak.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleSubmitCsvImport() {
    if (!csvText.trim()) return;
    onConfirm({
      title: 'Impor Kontak dari CSV',
      message: 'Impor baris data CSV ke daftar kontak terpusat Urus Chat?',
      confirmLabel: 'Impor CSV',
      onConfirm: async () => {
        const count = await onImportCsv(csvText);
        setImportNotice(`Berhasil mengimpor ${count} kontak baru.`);
        setShowCsvImport(false);
      },
    });
  }

  function handleSaveLabel(e: React.FormEvent) {
    e.preventDefault();
    if (!labelName.trim()) return;
    onConfirm({
      title: editingLabelId ? 'Simpan Perubahan Label' : 'Tambah Master Label',
      message: `${editingLabelId ? 'Perbarui' : 'Buat'} label "${labelName.trim()}"?`,
      confirmLabel: 'Simpan Label',
      onConfirm: async () => {
        if (editingLabelId) {
          await onUpdateLabel(editingLabelId, { name: labelName.trim(), color: labelColor });
        } else {
          await onCreateLabel({ name: labelName.trim(), color: labelColor });
        }
        setLabelName('');
        setEditingLabelId(null);
      },
    });
  }

  return (
    <div className="min-h-full w-full max-w-full overflow-x-hidden p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-bold text-cocoa-900">Kontak Terpusat & Label CRM</h1>
          <p className="text-xs sm:text-sm text-cocoa-600">
            Kelola seluruh kontak pelanggan omnichannel, segmentasi label warna, serta impor/ekspor CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLabelsPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-cream-100 px-3 py-2 text-xs font-semibold text-cocoa-800 hover:bg-cream-200"
          >
            <Tag className="h-3.5 w-3.5" />
            Kelola Label ({state.labels.length})
          </button>
          <button
            type="button"
            onClick={() => setShowCsvImport((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cream-200 bg-white px-3 py-2 text-xs font-semibold text-cocoa-800 hover:bg-cream-100"
          >
            <Upload className="h-3.5 w-3.5" />
            Impor CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cream-200 bg-white px-3 py-2 text-xs font-semibold text-cocoa-800 hover:bg-cream-100"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={openAddContact}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
          >
            <Plus className="h-4 w-4" />
            Tambah Kontak
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{importNotice}</span>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Panel Master Label */}
      {showLabelsPanel && (
        <div className="rounded-2xl border border-sand-300 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cocoa-900">Kelola Master Label CRM</h2>
            <button
              type="button"
              onClick={() => setShowLabelsPanel(false)}
              className="text-xs text-cocoa-600 hover:underline"
            >
              Tutup
            </button>
          </div>
          <form onSubmit={handleSaveLabel} className="flex flex-wrap items-center gap-2">
            <input
              required
              value={labelName}
              onChange={(e) => setLabelName(e.target.value)}
              placeholder="Nama label baru..."
              className="min-w-[180px] flex-1 rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <div className="flex items-center gap-1">
              {LABEL_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setLabelColor(col)}
                  className={`h-6 w-6 rounded-full border-2 ${
                    labelColor === col ? 'border-cocoa-900 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                  aria-label={`Pilih warna ${col}`}
                />
              ))}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-white"
            >
              {editingLabelId ? 'Perbarui Label' : 'Tambah Label'}
            </button>
          </form>

          <div className="flex flex-wrap gap-2 pt-1">
            {state.labels.map((lbl) => (
              <div
                key={lbl.id}
                className="inline-flex items-center gap-2 rounded-full border border-cream-200 bg-cream-50 pl-2.5 pr-1.5 py-1 text-xs"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: lbl.color }}
                />
                <span className="font-semibold text-cocoa-900">{lbl.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLabelId(lbl.id);
                    setLabelName(lbl.name);
                    setLabelColor(lbl.color);
                  }}
                  className="rounded p-0.5 text-cocoa-600 hover:text-cocoa-900"
                  aria-label={`Edit label ${lbl.name}`}
                >
                  <Edit3 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Hapus Master Label',
                      message: `Hapus label "${lbl.name}"? Label ini juga akan dilepas dari kontak terkait.`,
                      confirmLabel: 'Hapus Label',
                      variant: 'danger',
                      onConfirm: () => onDeleteLabel(lbl.id),
                    })
                  }
                  className="rounded p-0.5 text-red-600 hover:text-red-800"
                  aria-label={`Hapus label ${lbl.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Panel Impor CSV */}
      {showCsvImport && (
        <div className="rounded-2xl border border-sand-300 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cocoa-900">Impor Kontak via CSV</h2>
            <button
              type="button"
              onClick={() => setShowCsvImport(false)}
              className="text-xs text-cocoa-600 hover:underline"
            >
              Tutup
            </button>
          </div>
          <p className="text-xs text-cocoa-600">
            Format kolom: <code>Nama,Telepon,Email,Saluran,Label,Catatan</code> (atau pilih file .csv).
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setCsvText(String(reader.result || ''));
              reader.readAsText(file);
            }}
            className="block w-full text-xs text-cocoa-700"
          />
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-cream-200 bg-cream-50 p-3 font-mono text-xs text-cocoa-900"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCsvImport(false)}
              className="rounded-xl border border-cream-200 px-3 py-1.5 text-xs"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSubmitCsvImport}
              className="rounded-xl bg-cocoa-800 px-4 py-1.5 text-xs font-semibold text-white"
            >
              Proses Impor CSV
            </button>
          </div>
        </div>
      )}

      {/* Form Tambah / Edit Kontak */}
      {showForm && (
        <form
          onSubmit={handleSubmitContact}
          className="rounded-2xl border border-sand-300 bg-white p-4 space-y-3 shadow-xs"
        >
          <h2 className="text-sm font-bold text-cocoa-900">
            {editingContact ? `Edit Kontak: ${editingContact.name}` : 'Tambah Kontak Baru'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Lengkap"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Telepon (+62...)"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email (opsional)"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
            <select
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            >
              {state.channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-cocoa-700">Pilih Label:</div>
            <div className="flex flex-wrap gap-1.5">
              {state.labels.map((lbl) => {
                const active = selectedLabels.includes(lbl.id);
                return (
                  <button
                    key={lbl.id}
                    type="button"
                    onClick={() =>
                      setSelectedLabels((prev) =>
                        prev.includes(lbl.id) ? prev.filter((x) => x !== lbl.id) : [...prev, lbl.id]
                      )
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      active
                        ? 'text-white'
                        : 'border border-cream-200 bg-cream-50 text-cocoa-700'
                    }`}
                    style={active ? { backgroundColor: lbl.color } : undefined}
                  >
                    {lbl.name}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan pelanggan..."
            className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingContact(null);
              }}
              className="rounded-xl border border-cream-200 px-3.5 py-2 text-xs font-medium text-cocoa-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              Simpan Kontak
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-2xl border border-cream-200 bg-white p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-600" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, telepon, email, catatan..."
            className="w-full rounded-xl border border-cream-200 bg-cream-50 py-2 pl-9 pr-3 text-xs text-cocoa-900 focus:border-caramel-500 focus:outline-none"
          />
        </div>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs text-cocoa-900"
        >
          <option value="">Semua Saluran</option>
          {state.channels.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.name}
            </option>
          ))}
        </select>
        <select
          value={labelFilter}
          onChange={(e) => setLabelFilter(e.target.value)}
          className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs text-cocoa-900"
        >
          <option value="">Semua Label</option>
          {state.labels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Cards (< md) */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {filteredContacts.map((c) => {
          const ch = channelBadgeMeta(c.channelType);
          return (
            <div
              key={c.id}
              className="rounded-2xl border border-cream-200 bg-white p-4 space-y-2.5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-cocoa-900 truncate">{c.name}</div>
                  <div className="text-xs text-cocoa-600">{c.phone}</div>
                  {c.email && <div className="text-[11px] text-cocoa-600 truncate">{c.email}</div>}
                </div>
                <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${ch.bg} ${ch.text}`}>
                  {ch.short}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {c.labelIds.map((lid) => {
                  const lbl = state.labels.find((l) => l.id === lid);
                  if (!lbl) return null;
                  return (
                    <span
                      key={lid}
                      className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: lbl.color }}
                    >
                      {lbl.name}
                    </span>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-cream-100 text-[11px] text-cocoa-600">
                <span>Aktif: {formatWibDateShort(c.lastActiveAt)}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditContact(c)}
                    className="rounded-lg border border-cream-200 px-2.5 py-1 text-xs font-semibold text-cocoa-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirm({
                        title: 'Hapus Kontak',
                        message: `Hapus kontak "${c.name}" secara permanen?`,
                        confirmLabel: 'Hapus Kontak',
                        variant: 'danger',
                        onConfirm: () => onDeleteContact(c.id),
                      })
                    }
                    className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block rounded-2xl border border-cream-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-cream-200 bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-cocoa-700">
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Telepon</th>
                <th className="px-4 py-3">Saluran</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3">Terakhir Aktif</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100 text-xs">
              {filteredContacts.map((c) => {
                const ch = channelBadgeMeta(c.channelType);
                return (
                  <tr key={c.id} className="hover:bg-cream-50/80">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-cocoa-900">{c.name}</div>
                      <div className="text-[11px] text-cocoa-600">{c.email || c.notes || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-cocoa-800 whitespace-nowrap">{c.phone || '-'}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${ch.bg} ${ch.text}`}>
                        {ch.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {c.labelIds.length === 0 ? (
                          <span className="text-cocoa-600/60">-</span>
                        ) : (
                          c.labelIds.map((lid) => {
                            const lbl = state.labels.find((l) => l.id === lid);
                            if (!lbl) return null;
                            return (
                              <span
                                key={lid}
                                className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white"
                                style={{ backgroundColor: lbl.color }}
                              >
                                {lbl.name}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-cocoa-600 whitespace-nowrap">
                      {formatWibDateShort(c.lastActiveAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditContact(c)}
                          className="rounded-lg border border-cream-200 px-2.5 py-1 text-xs font-medium text-cocoa-800 hover:bg-cream-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onConfirm({
                              title: 'Hapus Kontak',
                              message: `Apakah Anda yakin ingin menghapus kontak "${c.name}"?`,
                              confirmLabel: 'Hapus Kontak',
                              variant: 'danger',
                              onConfirm: () => onDeleteContact(c.id),
                            })
                          }
                          className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredContacts.length === 0 && (
          <div className="p-8 text-center text-xs text-cocoa-600 flex flex-col items-center gap-2">
            <Users className="h-6 w-6 text-sand-300" />
            Tidak ada kontak ditemukan.
          </div>
        )}
      </div>
    </div>
  );
}
