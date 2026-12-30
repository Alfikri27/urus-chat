'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import { ContactPhone } from '@/components/ContactPhone';
import { contactPhone } from '@/lib/phone';
import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Download,
  Edit3,
  MessageCircle,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppDataState, ConfirmRequest, Contact } from '@/lib/types';
import { buildContactsCsv } from '@/lib/mock-data';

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
    alamat?: string;
    tanggalLahir?: string;
    perusahaan?: string;
    jabatan?: string;
  }) => Promise<void>;
  onUpdateContact: (
    id: string,
    patch: {
      name?: string;
      phone?: string;
      email?: string;
      channelId?: string;
      labelIds?: string[];
      notes?: string;
      alamat?: string;
      tanggalLahir?: string;
      perusahaan?: string;
      jabatan?: string;
    }
  ) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
  onImportCsv: (csvText: string) => Promise<number>;
  onCreateLabel: (payload: { name: string; color: string }) => Promise<void>;
  onUpdateLabel: (id: string, patch: { name: string; color: string }) => Promise<void>;
  onDeleteLabel: (id: string) => Promise<void>;
}

function deriveSentiment(contact: Contact): { label: string; cls: string } {
  if (contact.labelIds.includes('lbl-complaint')) {
    return { label: 'Negatif', cls: 'bg-red-50 text-red-700' };
  }
  if (contact.labelIds.includes('lbl-vip') || contact.labelIds.includes('lbl-promo')) {
    return { label: 'Positif', cls: 'bg-[#DCFCE7] text-[#15803D]' };
  }
  return { label: 'Netral', cls: 'bg-[#F3F4F6] text-[#4B5563]' };
}

export function ContactsModule({
  state,
  onConfirm,
  onCreateContact,
  onUpdateContact,
  onDeleteContact,
  onImportCsv,
  onCreateLabel,
  onDeleteLabel,
}: ContactsModuleProps) {
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterChannelId, setFilterChannelId] = useState('');
  const [filterLabelId, setFilterLabelId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAddDropdown, setShowAddDropdown] = useState(false);
  const [openActionId, setOpenActionId] = useState<string | null>(null);

  // Modals
  const [showContactModal, setShowContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'Nama,Telepon,Email,Saluran,Label,Catatan\nRina Kusuma,+62 812-9900-1122,rina@tokobunga.id,whatsapp,VIP,Pelanggan baru'
  );

  // Label quick add
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#16A34A');

  // Contact form
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    channelId: state.channels[0]?.id || '',
    labelIds: [] as string[],
    notes: '',
    alamat: '',
    tanggalLahir: '',
    perusahaan: '',
    jabatan: '',
  });

  useBackLayer(showFilters, () => setShowFilters(false));
  useBackLayer(showAddDropdown, () => setShowAddDropdown(false));
  useBackLayer(openActionId !== null, () => setOpenActionId(null));
  useBackLayer(showContactModal, () => setShowContactModal(false));
  useBackLayer(showImportModal, () => setShowImportModal(false));
  useBackLayer(showLabelModal, () => setShowLabelModal(false));

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.contacts.filter((c) => {
      if (filterChannelId && c.channelId !== filterChannelId) return false;
      if (filterLabelId && !c.labelIds.includes(filterLabelId)) return false;
      if (!q) return true;
      return [c.name, c.phone, c.email, c.perusahaan, c.notes]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [state.contacts, search, filterChannelId, filterLabelId]);

  function openCreateModal() {
    setEditingContact(null);
    setForm({
      name: '',
      phone: '',
      email: '',
      channelId: state.channels[0]?.id || '',
      labelIds: [],
      notes: '',
      alamat: '',
      tanggalLahir: '',
      perusahaan: '',
      jabatan: '',
    });
    setShowAddDropdown(false);
    setShowContactModal(true);
  }

  function openEditModal(c: Contact) {
    setEditingContact(c);
    setForm({
      name: c.name,
      phone: c.phone,
      email: c.email,
      channelId: c.channelId,
      labelIds: c.labelIds,
      notes: c.notes,
      alamat: c.alamat || '',
      tanggalLahir: c.tanggalLahir || '',
      perusahaan: c.perusahaan || '',
      jabatan: c.jabatan || '',
    });
    setOpenActionId(null);
    setShowContactModal(true);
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

  function handleSubmitContact(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || (!editingContact && !form.phone.trim())) return;
    onConfirm({
      title: editingContact ? 'Simpan Perubahan Kontak' : 'Tambah Kontak Baru',
      message: `${editingContact ? 'Perbarui' : 'Tambahkan'} kontak "${form.name.trim()}" (${form.phone.trim() || 'tanpa nomor'})?`,
      confirmLabel: 'Simpan Kontak',
      onConfirm: async () => {
        if (editingContact) {
          await onUpdateContact(editingContact.id, form);
        } else {
          await onCreateContact(form);
        }
        setShowContactModal(false);
      },
    });
  }

  return (
    <div className="min-h-full w-full max-w-full bg-white p-4 sm:p-6 space-y-4 overflow-x-hidden">
      {/* HEADER TITLE PERSIS sc-04-kontak.png */}
      <h1 className="text-lg sm:text-xl font-bold text-[#111827]">List Kontak</h1>

      {/* TOOLBAR: SEARCH + FILTER ON LEFT; CSV, KONTAK GOOGLE, TAMBAH KONTAK ON RIGHT */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 min-w-[220px] max-w-md items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor kontak"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-xs focus:border-[#16A34A] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            title="Filter Kontak"
            aria-label="Filter Kontak"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              showFilters || filterChannelId || filterLabelId
                ? 'border-[#16A34A] bg-[#F0FDF4] text-[#16A34A]'
                : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            <span>CSV</span>
            <Download className="h-3.5 w-3.5 text-[#6B7280]" />
          </button>

          <button
            type="button"
            onClick={() =>
              onConfirm({
                title: 'Sinkronisasi Kontak Google',
                message: 'Sinkronkan kontak dari akun Google Workspace Anda ke Urus Chat atau impor melalui CSV?',
                confirmLabel: 'Buka Impor CSV',
                onConfirm: () => setShowImportModal(true),
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            <span>Kontak Google</span>
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-50 text-[10px] font-extrabold text-blue-600">
              G
            </span>
          </button>

          {/* Green Dropdown Button Tambah Kontak */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddDropdown((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#15803D]"
            >
              <span>Tambah Kontak</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {showAddDropdown && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[#E5E7EB] bg-white py-1.5 shadow-xl z-30">
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#16A34A]" />
                  Tambah Kontak Manual
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddDropdown(false);
                    setShowImportModal(true);
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#16A34A]" />
                  Impor dari CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddDropdown(false);
                    setShowLabelModal(true);
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <Tag className="h-3.5 w-3.5 text-[#16A34A]" />
                  Kelola Label ({state.labels.length})
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* EXPANDABLE FILTER BAR */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3">
          <select
            value={filterChannelId}
            onChange={(e) => setFilterChannelId(e.target.value)}
            className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs"
          >
            <option value="">Semua Channel</option>
            {state.channels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>
          <select
            value={filterLabelId}
            onChange={(e) => setFilterLabelId(e.target.value)}
            className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs"
          >
            <option value="">Semua Label</option>
            {state.labels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          {(filterChannelId || filterLabelId) && (
            <button
              type="button"
              onClick={() => {
                setFilterChannelId('');
                setFilterLabelId('');
              }}
              className="text-xs font-semibold text-[#16A34A] hover:underline"
            >
              Reset Filter
            </button>
          )}
          <span className="ml-auto text-xs text-[#6B7280]">
            Menampilkan <strong>{filteredContacts.length}</strong> dari {state.contacts.length} kontak
          </span>
        </div>
      )}

      {/* TABEL LENGKAP KONTAK (OVERFLOW-X-AUTO, 13 KOLOM PERSIS SOCIALCHAT) */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#111827]">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={
                      filteredContacts.length > 0 &&
                      selectedIds.length === filteredContacts.length
                    }
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? filteredContacts.map((c) => c.id) : [])
                    }
                    className="h-4 w-4 rounded accent-[#16A34A]"
                  />
                </th>
                <th className="px-3 py-3 font-bold">Nama</th>
                <th className="hidden px-3 py-3 font-bold sm:table-cell">Nomor</th>
                <th className="px-3 py-3 font-bold">Channel</th>
                <th className="px-3 py-3 font-bold">Label</th>
                <th className="px-3 py-3 font-bold">Catatan</th>
                <th className="px-3 py-3 font-bold">Alamat</th>
                <th className="px-3 py-3 font-bold">Tanggal Lahir</th>
                <th className="px-3 py-3 font-bold">Perusahaan</th>
                <th className="px-3 py-3 font-bold">Jabatan</th>
                <th className="px-3 py-3 font-bold">Pemilik Kontak / Agen</th>
                <th className="px-3 py-3 font-bold">Sentimen</th>
                <th className="px-4 py-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredContacts.map((contact) => {
                const channel = state.channels.find((ch) => ch.id === contact.channelId);
                const conv = state.conversations.find((cv) => cv.contactId === contact.id);
                const owner = state.agents.find((a) => a.id === conv?.assignedAgentId) || state.agents[0];
                const sentiment = deriveSentiment(contact);

                return (
                  <tr key={contact.id} className="hover:bg-[#F9FAFB] transition-colors">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(contact.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, contact.id]
                              : prev.filter((id) => id !== contact.id)
                          )
                        }
                        className="h-4 w-4 rounded accent-[#16A34A]"
                      />
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#111827] whitespace-nowrap">
                      {contact.name}
                      <ContactPhone contact={contact} className="mt-1 font-normal sm:hidden" />
                    </td>
                    <td className="hidden px-3 py-3 font-mono whitespace-nowrap sm:table-cell">
                      <ContactPhone contact={contact} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 text-[#374151]">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#16A34A] text-white">
                          <MessageCircle className="h-2.5 w-2.5" />
                        </span>
                        <span>{channel?.name || contact.channelType}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {contact.labelIds.length === 0 ? (
                        <span className="text-[#9CA3AF]">-</span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-[160px]">
                          {contact.labelIds.map((lid) => {
                            const lbl = state.labels.find((l) => l.id === lid);
                            if (!lbl) return null;
                            return (
                              <span
                                key={lid}
                                className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                                style={{ backgroundColor: lbl.color }}
                              >
                                {lbl.name}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 max-w-[180px] truncate text-[#4B5563]" title={contact.notes}>
                      {contact.notes || '-'}
                    </td>
                    <td className="px-3 py-3 max-w-[150px] truncate text-[#4B5563]" title={contact.alamat}>
                      {contact.alamat || '-'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[#4B5563]">
                      {contact.tanggalLahir || '-'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[#4B5563]">
                      {contact.perusahaan || '-'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[#4B5563]">
                      {contact.jabatan || '-'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[#374151]">
                      {owner?.name || '-'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${sentiment.cls}`}>
                        {sentiment.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenActionId((prev) => (prev === contact.id ? null : contact.id))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#374151] hover:bg-[#F3F4F6]"
                      >
                        <span>Aksi Kontak</span>
                        <ChevronDown className="h-3 w-3" />
                      </button>

                      {openActionId === contact.id && (
                        <div className="absolute right-4 mt-1 w-36 rounded-xl border border-[#E5E7EB] bg-white py-1 shadow-xl z-20 text-left">
                          <button
                            type="button"
                            onClick={() => openEditModal(contact)}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[#111827] hover:bg-[#F3F4F6]"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#16A34A]" />
                            Edit Kontak
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenActionId(null);
                              onConfirm({
                                title: 'Hapus Kontak',
                                message: `Hapus kontak "${contact.name}" (${contactPhone(contact).label}) secara permanen?`,
                                confirmLabel: 'Hapus',
                                variant: 'danger',
                                onConfirm: () => onDeleteContact(contact.id),
                              });
                            }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus Kontak
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL TAMBAH / EDIT KONTAK */}
      {showContactModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitContact}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">
                {editingContact ? `Edit Kontak: ${editingContact.name}` : 'Tambah Kontak Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Nama Lengkap *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Nomor Telepon / WA{editingContact ? '' : ' *'}
                </label>
                <input
                  required={!editingContact}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Channel</label>
                <select
                  value={form.channelId}
                  onChange={(e) => setForm({ ...form, channelId: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                >
                  {state.channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Perusahaan</label>
                <input
                  value={form.perusahaan}
                  onChange={(e) => setForm({ ...form, perusahaan: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Jabatan</label>
                <input
                  value={form.jabatan}
                  onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Tanggal Lahir</label>
                <input
                  type="date"
                  value={form.tanggalLahir}
                  onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Alamat</label>
                <input
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Label</label>
              <div className="flex flex-wrap gap-1.5">
                {state.labels.map((l) => {
                  const active = form.labelIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          labelIds: active
                            ? prev.labelIds.filter((id) => id !== l.id)
                            : [...prev.labelIds, l.id],
                        }))
                      }
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        active
                          ? 'border-transparent text-white'
                          : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                      }`}
                      style={active ? { backgroundColor: l.color } : undefined}
                    >
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Catatan</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#374151]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Simpan Kontak
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL IMPOR CSV */}
      {showImportModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">Impor Kontak CSV</h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#6B7280]">
              Format kolom: <code>Nama,Telepon,Email,Saluran,Label,Catatan</code>
            </p>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 font-mono text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#374151]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Impor Kontak dari CSV',
                    message: 'Tambahkan seluruh baris kontak dari teks CSV ini ke daftar kontak Urus Chat?',
                    confirmLabel: 'Impor Sekarang',
                    onConfirm: async () => {
                      await onImportCsv(csvText);
                      setShowImportModal(false);
                    },
                  })
                }
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Impor CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KELOLA LABEL */}
      {showLabelModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">Kelola Label Kontak</h3>
              <button
                type="button"
                onClick={() => setShowLabelModal(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newLabelName.trim()) return;
                onConfirm({
                  title: 'Tambah Label Baru',
                  message: `Buat label baru "${newLabelName.trim()}"?`,
                  confirmLabel: 'Buat Label',
                  onConfirm: async () => {
                    await onCreateLabel({ name: newLabelName.trim(), color: newLabelColor });
                    setNewLabelName('');
                  },
                });
              }}
              className="flex gap-2"
            >
              <input
                required
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder="Nama label..."
                className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
              <input
                type="color"
                value={newLabelColor}
                onChange={(e) => setNewLabelColor(e.target.value)}
                className="h-9 w-10 rounded-lg border border-[#E5E7EB] p-1"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Tambah
              </button>
            </form>
            <div className="max-h-56 space-y-1.5 overflow-y-auto">
              {state.labels.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: l.color }} />
                    <span className="font-semibold text-[#111827]">{l.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirm({
                        title: 'Hapus Label',
                        message: `Hapus label "${l.name}"?`,
                        confirmLabel: 'Hapus',
                        variant: 'danger',
                        onConfirm: () => onDeleteLabel(l.id),
                      })
                    }
                    className="text-red-600 hover:bg-red-50 rounded p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
