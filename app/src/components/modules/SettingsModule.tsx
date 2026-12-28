'use client';

import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  Edit3,
  KeyRound,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
  Users,
  Workflow,
} from 'lucide-react';
import { GeminiUsageStrip } from '@/components/GeminiUsageStrip';
import type {
  AiSettings,
  AppDataState,
  AutoResponseConfig,
  ConfirmRequest,
  DaySchedule,
  Label,
  WorkspaceProfile,
} from '@/lib/types';
import { getInitials } from '@/lib/mock-data';

export type SettingsSubTab =
  | 'akun'
  | 'pesan'
  | 'paket'
  | 'otomatisasi'
  | 'agen'
  | 'kontak'
  | 'keamanan'
  | 'sla'
  | 'topik'
  | 'api_key'
  | 'agent_mcp'
  | 'notifikasi';

interface SettingsModuleProps {
  state: AppDataState;
  initialSubTab?: SettingsSubTab;
  workspaceProfile: WorkspaceProfile;
  workerUrl: string;
  workerOnline: boolean;
  onConfirm: (req: ConfirmRequest) => void;
  onSaveWorkspaceProfile: (profile: WorkspaceProfile) => void;
  onSaveAutoResponse: (cfg: AutoResponseConfig) => Promise<void>;
  onAddAgent: (payload: { name: string; role: string; email: string }) => void;
  onDeleteAgent: (id: string) => void;
  onCreateLabel: (payload: { name: string; color: string }) => Promise<void>;
  onUpdateLabel: (id: string, patch: { name: string; color: string }) => Promise<void>;
  onDeleteLabel: (id: string) => Promise<void>;
  onSaveAiSettings: (settings: AiSettings) => Promise<void>;
  onUpdateWorkerUrl: (url: string) => Promise<void>;
}

const MENU_ITEMS: Array<{
  key: SettingsSubTab;
  label: string;
  hasChevron?: boolean;
}> = [
  { key: 'akun', label: 'Akun', hasChevron: true },
  { key: 'pesan', label: 'Pesan' },
  { key: 'paket', label: 'Paket & Pembayaran' },
  { key: 'otomatisasi', label: 'Otomatisasi', hasChevron: true },
  { key: 'agen', label: 'Agen', hasChevron: true },
  { key: 'kontak', label: 'Kontak', hasChevron: true },
  { key: 'keamanan', label: 'Keamanan' },
  { key: 'sla', label: 'SLA' },
  { key: 'topik', label: 'Topik Obrolan' },
  { key: 'api_key', label: 'API Key', hasChevron: true },
  { key: 'agent_mcp', label: 'Agent MCP' },
  { key: 'notifikasi', label: 'Notifikasi' },
];

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const LABEL_COLORS = [
  '#16A34A',
  '#2563EB',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
  '#4B5563',
];

export function SettingsModule({
  state,
  initialSubTab = 'akun',
  workspaceProfile,
  workerUrl,
  workerOnline,
  onConfirm,
  onSaveWorkspaceProfile,
  onSaveAutoResponse,
  onAddAgent,
  onDeleteAgent,
  onCreateLabel,
  onUpdateLabel,
  onDeleteLabel,
  onSaveAiSettings,
  onUpdateWorkerUrl,
}: SettingsModuleProps) {
  const [activeTab, setActiveTab] = useState<SettingsSubTab>(initialSubTab);

  useEffect(() => {
    setActiveTab(initialSubTab);
  }, [initialSubTab]);

  // 1. Akun state
  const [akunSub, setAkunSub] = useState<'profil' | 'password'>('profil');
  const [profileDraft, setProfileDraft] = useState<WorkspaceProfile>(workspaceProfile);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });

  useEffect(() => {
    setProfileDraft(workspaceProfile);
  }, [workspaceProfile]);

  // 2. Pesan settings
  const [msgSettings, setMsgSettings] = useState({
    showAgentName: true,
    enterToSend: true,
    autoResolveHours: 24,
    csatOnResolve: true,
    defaultGreeting: 'Halo Kak, ada yang bisa tim Urus Chat bantu hari ini?',
  });

  // 4. Otomatisasi (Auto Response & Business Hours WIB)
  const [autoDraft, setAutoDraft] = useState<AutoResponseConfig>(state.autoResponse);
  const [autoMode, setAutoMode] = useState<'online' | 'offline'>('online');

  // 5. Agen
  const [agentName, setAgentName] = useState('');
  const [agentRole, setAgentRole] = useState('CS Agent');
  const [agentEmail, setAgentEmail] = useState('');

  // 6. Kontak & Label
  const [editingLabel, setEditingLabel] = useState<Label | null>(null);
  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState('#16A34A');

  // 7. Keamanan
  const [secSettings, setSecSettings] = useState({
    twoFactor: true,
    ipWhitelist: false,
    sessionTimeoutMin: 120,
    maskPhoneForAgent: false,
  });

  // 8. SLA
  const [slaSettings, setSlaSettings] = useState({
    firstResponseTargetMin: 3,
    resolutionTargetMin: 30,
    escalateAfterMin: 10,
    notifySupervisor: true,
  });

  // 9. Topik Obrolan
  const [topics, setTopics] = useState<Array<{ id: string; name: string; color: string; count: number }>>([
    { id: 'top-1', name: 'Informasi Harga & Katalog', color: '#16A34A', count: 42 },
    { id: 'top-2', name: 'Status Pesanan & Pengiriman', color: '#2563EB', count: 31 },
    { id: 'top-3', name: 'Permintaan Invoice & Pembayaran', color: '#D97706', count: 19 },
    { id: 'top-4', name: 'Komplain & Penggantian Produk', color: '#DC2626', count: 7 },
    { id: 'top-5', name: 'Kemitraan Reseller & B2B', color: '#7C3AED', count: 14 },
  ]);
  const [newTopicName, setNewTopicName] = useState('');

  // 10. API Key & Worker
  const [workerUrlInput, setWorkerUrlInput] = useState(workerUrl);
  const [apiKeys, setApiKeys] = useState([
    { id: 'key-1', name: 'Urus Chat Production Webhook', prefix: 'uc_live_***8a9f', createdAt: '12 Des 2026', active: true },
    { id: 'key-2', name: 'Integrasi ERP Gudang', prefix: 'uc_live_***3c4e', createdAt: '19 Des 2026', active: true },
  ]);
  const [newKeyName, setNewKeyName] = useState('');

  // 11. Agent MCP & AI Settings
  const [aiDraft, setAiDraft] = useState<AiSettings>(state.aiSettings);
  const [mcpEndpoint, setMcpEndpoint] = useState('http://127.0.0.1:3894/mcp');
  const [mcpEnabled, setMcpEnabled] = useState(true);

  // 12. Notifikasi
  const [notifSettings, setNotifSettings] = useState({
    soundNewChat: true,
    browserPush: true,
    emailDailySummary: true,
    waDisconnectAlert: true,
    slaBreachAlert: true,
  });

  function updateScheduleDay(mode: 'online' | 'offline', dayIdx: number, patch: Partial<DaySchedule>) {
    setAutoDraft((prev) => ({
      ...prev,
      [mode]: {
        ...prev[mode],
        schedule: prev[mode].schedule.map((s) => (s.day === dayIdx ? { ...s, ...patch } : s)),
      },
    }));
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarPreview(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex min-h-full w-full max-w-full flex-col md:flex-row bg-[#F3F4F6]">
      {/* SUB-SIDEBAR 12 MENU (PERSIS SOCIALCHAT) */}
      <aside className="w-full md:w-56 lg:w-60 shrink-0 border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-white">
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-sm font-bold text-[#111827]">Pengaturan</h2>
        </div>
        <nav
          className="flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible px-3 pb-3 md:pb-6 no-scrollbar"
          aria-label="Menu Pengaturan"
        >
          {MENU_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex shrink-0 md:w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${
                  active
                    ? 'bg-[#F3F4F6] font-bold text-[#111827]'
                    : 'font-medium text-[#374151] hover:bg-[#F9FAFB] hover:text-[#111827]'
                }`}
              >
                <span className="truncate">{item.label}</span>
                {item.hasChevron && (
                  <ChevronRight className="hidden md:block h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* MAIN CONTENT PANEL */}
      <div className="min-w-0 flex-1 p-4 sm:p-6">
        {/* 1. AKUN */}
        {activeTab === 'akun' && (
          <div className="mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            {/* Pill tabs Edit Profil | Ubah Password */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAkunSub('profil')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                  akunSub === 'profil'
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                Edit Profil
              </button>
              <button
                type="button"
                onClick={() => setAkunSub('password')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                  akunSub === 'password'
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                Ubah Password
              </button>
            </div>

            {akunSub === 'profil' ? (
              <div className="space-y-5">
                {/* Pemberitahuan Box (100% Urus Chat branding) */}
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5">
                  <div className="text-xs font-bold text-[#B45309] mb-1">Pemberitahuan</div>
                  <p className="text-xs text-[#78350F] leading-relaxed">
                    Jika Anda mengubah data profil workspace di dalam Urus Chat, perubahan ini akan otomatis tersinkronisasi ke seluruh saluran omnichannel dan tim agen Anda.
                  </p>
                </div>

                {/* Foto Profile */}
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E5E7EB] bg-gradient-to-br from-[#16A34A] to-[#15803D] text-xl font-bold text-white">
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Foto Profil" className="h-full w-full object-cover" />
                    ) : (
                      getInitials(profileDraft.name)
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[#111827]">Foto Profile</div>
                    <p className="text-[11px] text-[#6B7280]">
                      Besar file: maksimum 5MB. Ekstensi file yang diperbolehkan: .JPG .JPEG .PNG
                    </p>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-4 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]">
                      <Upload className="h-3.5 w-3.5" />
                      Pilih Foto
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Nama</label>
                    <input
                      value={profileDraft.name}
                      onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                      className="w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#16A34A] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Nomor Ponsel</label>
                    <input
                      value={profileDraft.phone}
                      onChange={(e) => setProfileDraft({ ...profileDraft, phone: e.target.value })}
                      className="w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#16A34A] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Email Workspace</label>
                      <input
                        type="email"
                        value={profileDraft.email}
                        onChange={(e) => setProfileDraft({ ...profileDraft, email: e.target.value })}
                        className="w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#16A34A] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Subtitle Brand</label>
                      <input
                        value={profileDraft.brandSubtitle}
                        onChange={(e) => setProfileDraft({ ...profileDraft, brandSubtitle: e.target.value })}
                        className="w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#16A34A] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan Perubahan Profil Akun',
                      message: `Perbarui nama workspace menjadi "${profileDraft.name}" dan nomor ponsel "${profileDraft.phone}"?`,
                      confirmLabel: 'Simpan Perubahan',
                      onConfirm: () => onSaveWorkspaceProfile(profileDraft),
                    })
                  }
                  className="w-full rounded-lg bg-[#16A34A] py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#15803D] transition-colors"
                >
                  Simpan Perubahan
                </button>
              </div>
            ) : (
              <div className="space-y-4 max-w-lg">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Password Saat Ini</label>
                  <input
                    type="password"
                    value={pwForm.current}
                    onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
                    placeholder="Masukkan password saat ini"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Password Baru</label>
                  <input
                    type="password"
                    value={pwForm.next}
                    onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Konfirmasi Password Baru</label>
                  <input
                    type="password"
                    value={pwForm.confirm}
                    onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })}
                    placeholder="Ulangi password baru"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  disabled={!pwForm.current || !pwForm.next || pwForm.next !== pwForm.confirm}
                  onClick={() =>
                    onConfirm({
                      title: 'Ubah Password Akun',
                      message: 'Apakah Anda yakin ingin memperbarui password akun Urus Chat Anda?',
                      confirmLabel: 'Ubah Password',
                      onConfirm: () => setPwForm({ current: '', next: '', confirm: '' }),
                    })
                  }
                  className="w-full rounded-lg bg-[#16A34A] py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#15803D] disabled:opacity-50"
                >
                  Simpan Password Baru
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2. PESAN */}
        {activeTab === 'pesan' && (
          <div className="mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-4">
              <MessageSquare className="h-5 w-5 text-[#16A34A]" />
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Pengaturan Pesan & Kotak Masuk</h3>
                <p className="text-xs text-[#6B7280]">Atur perilaku pengiriman pesan, tanda tangan agen, dan penyelesaian obrolan.</p>
              </div>
            </div>
            <div className="space-y-4">
              {[
                { key: 'showAgentName' as const, label: 'Tampilkan Nama Agen di Pesan Keluar', desc: 'Sertakan nama CS yang membalas di bagian atas bubble pesan pelanggan.' },
                { key: 'enterToSend' as const, label: 'Tekan Enter untuk Mengirim Pesan', desc: 'Gunakan Shift + Enter untuk membuat baris baru di kotak pesan.' },
                { key: 'csatOnResolve' as const, label: 'Kirim Survei CSAT saat Obrolan Selesai', desc: 'Otomatis kirim penilaian kepuasan bintang 1-5 ketika tiket ditutup.' },
              ].map((item) => (
                <label key={item.key} className="flex items-start justify-between gap-4 rounded-xl border border-[#E5E7EB] p-3.5 cursor-pointer hover:bg-[#F9FAFB]">
                  <div>
                    <div className="text-xs font-bold text-[#111827]">{item.label}</div>
                    <div className="text-[11px] text-[#6B7280]">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={msgSettings[item.key]}
                    onChange={(e) => setMsgSettings({ ...msgSettings, [item.key]: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-[#16A34A]"
                  />
                </label>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Auto-Resolve Obrolan (Jam)</label>
                  <input
                    type="number"
                    min={1}
                    value={msgSettings.autoResolveHours}
                    onChange={(e) => setMsgSettings({ ...msgSettings, autoResolveHours: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Sapaan Default</label>
                  <input
                    value={msgSettings.defaultGreeting}
                    onChange={(e) => setMsgSettings({ ...msgSettings, defaultGreeting: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Simpan Pengaturan Pesan',
                    message: 'Terapkan pengaturan perilaku pesan untuk seluruh agen Urus Chat?',
                    confirmLabel: 'Simpan',
                    onConfirm: () => undefined,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Pengaturan Pesan
              </button>
            </div>
          </div>
        )}

        {/* 3. PAKET & PEMBAYARAN */}
        {activeTab === 'paket' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="rounded-xl border border-[#BBF7D0] bg-gradient-to-r from-[#F0FDF4] to-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#16A34A] px-2.5 py-0.5 text-[10px] font-bold text-white">
                  PAKET AKTIF
                </span>
                <h3 className="text-lg font-bold text-[#111827]">Urus Chat Business Pro</h3>
                <p className="text-xs text-[#4B5563]">
                  Berlaku hingga 25 Januari 2027 · Kuota 10 Channel Omnichannel · Unlimited Agen & Broadcast
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Perpanjang Paket Urus Chat',
                    message: 'Buat tagihan perpanjangan Paket Urus Chat Business Pro (Rp 499.000/bulan)?',
                    confirmLabel: 'Buat Tagihan',
                    onConfirm: () => undefined,
                  })
                }
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Perpanjang Paket
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Channel Terhubung', val: `${state.channels.length} / 10`, pct: (state.channels.length / 10) * 100 },
                { label: 'Agen Aktif', val: `${state.agents.length} / 25`, pct: (state.agents.length / 25) * 100 },
                { label: 'Kontak Tersimpan', val: `${state.contacts.length} / 50.000`, pct: 12 },
              ].map((q) => (
                <div key={q.label} className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-2">
                  <div className="text-xs text-[#6B7280]">{q.label}</div>
                  <div className="text-base font-bold text-[#111827]">{q.val}</div>
                  <div className="h-1.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
                    <div className="h-full rounded-full bg-[#16A34A]" style={{ width: `${Math.min(100, q.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
              <div className="flex items-center gap-2 border-b border-[#E5E7EB] px-5 py-3.5">
                <CreditCard className="h-4 w-4 text-[#16A34A]" />
                <span className="text-xs font-bold text-[#111827]">Riwayat Pembayaran</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F9FAFB] text-[#6B7280] border-b border-[#E5E7EB]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">No. Invoice</th>
                      <th className="px-4 py-2.5 font-semibold">Tanggal</th>
                      <th className="px-4 py-2.5 font-semibold">Paket</th>
                      <th className="px-4 py-2.5 font-semibold">Nominal</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {[
                      { inv: 'INV-UC-202612', date: '25 Des 2026', plan: 'Business Pro (Bulanan)', amount: 'Rp 499.000', status: 'Lunas' },
                      { inv: 'INV-UC-202611', date: '25 Nov 2026', plan: 'Business Pro (Bulanan)', amount: 'Rp 499.000', status: 'Lunas' },
                    ].map((row) => (
                      <tr key={row.inv}>
                        <td className="px-4 py-3 font-mono font-semibold text-[#111827]">{row.inv}</td>
                        <td className="px-4 py-3 text-[#4B5563]">{row.date}</td>
                        <td className="px-4 py-3 text-[#111827]">{row.plan}</td>
                        <td className="px-4 py-3 font-semibold text-[#111827]">{row.amount}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 4. OTOMATISASI (AUTO RESPONSE + JAM KERJA WIB) */}
        {activeTab === 'otomatisasi' && (
          <div className="mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
              <div className="flex items-center gap-2.5">
                <Workflow className="h-5 w-5 text-[#16A34A]" />
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">Balasan Otomatis & Jam Operasional ({autoDraft.timezone})</h3>
                  <p className="text-xs text-[#6B7280]">Kirim pesan sapaan otomatis saat jam kerja (Online) maupun di luar jam kerja (Offline).</p>
                </div>
              </div>
              <div className="flex gap-1.5 rounded-lg bg-[#F3F4F6] p-1">
                {(['online', 'offline'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAutoMode(m)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      autoMode === m ? 'bg-[#16A34A] text-white' : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {m === 'online' ? 'Jam Kerja (Online)' : 'Luar Jam Kerja (Offline)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#111827]">
                    Aktifkan Balasan Otomatis ({autoMode === 'online' ? 'Online' : 'Offline'})
                  </div>
                  <div className="text-[11px] text-[#6B7280]">
                    Pesan akan dikirim otomatis ke pelanggan saat pertama kali mengirim pesan.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoDraft[autoMode].enabled}
                  onChange={(e) =>
                    setAutoDraft({
                      ...autoDraft,
                      [autoMode]: { ...autoDraft[autoMode], enabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[#16A34A]"
                />
              </label>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Teks Balasan Otomatis</label>
                <textarea
                  rows={3}
                  value={autoDraft[autoMode].message}
                  onChange={(e) =>
                    setAutoDraft({
                      ...autoDraft,
                      [autoMode]: { ...autoDraft[autoMode], message: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs sm:text-sm focus:border-[#16A34A] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#111827]">Jadwal Operasional Mingguan (WIB)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {autoDraft[autoMode].schedule.map((item) => (
                    <div
                      key={item.day}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs"
                    >
                      <label className="flex items-center gap-2 font-medium text-[#111827] min-w-[82px]">
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) => updateScheduleDay(autoMode, item.day, { enabled: e.target.checked })}
                          className="accent-[#16A34A]"
                        />
                        {DAY_NAMES[item.day]}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          disabled={!item.enabled}
                          value={item.start}
                          onChange={(e) => updateScheduleDay(autoMode, item.day, { start: e.target.value })}
                          className="rounded border border-[#E5E7EB] px-1.5 py-1 text-[11px] disabled:opacity-40"
                        />
                        <span className="text-[#9CA3AF]">-</span>
                        <input
                          type="time"
                          disabled={!item.enabled}
                          value={item.end}
                          onChange={(e) => updateScheduleDay(autoMode, item.day, { end: e.target.value })}
                          className="rounded border border-[#E5E7EB] px-1.5 py-1 text-[11px] disabled:opacity-40"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Simpan Pengaturan Otomatisasi',
                    message: 'Simpan pesan balasan otomatis dan jadwal jam operasional WIB?',
                    confirmLabel: 'Simpan Otomatisasi',
                    onConfirm: () => onSaveAutoResponse(autoDraft),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Pengaturan Otomatisasi
              </button>
            </div>
          </div>
        )}

        {/* 5. AGEN */}
        {activeTab === 'agen' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[#16A34A]" />
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">Tambah Agen / Tim CS</h3>
                  <p className="text-xs text-[#6B7280]">Undang anggota tim untuk menangani percakapan omnichannel bersama.</p>
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!agentName.trim() || !agentEmail.trim()) return;
                  onConfirm({
                    title: 'Tambah Agen Baru',
                    message: `Tambahkan agen "${agentName.trim()}" (${agentRole}) dengan email ${agentEmail.trim()}?`,
                    confirmLabel: 'Tambah Agen',
                    onConfirm: () => {
                      onAddAgent({ name: agentName.trim(), role: agentRole, email: agentEmail.trim() });
                      setAgentName('');
                      setAgentEmail('');
                    },
                  });
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
              >
                <input
                  required
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="Nama lengkap agen"
                  className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  value={agentEmail}
                  onChange={(e) => setAgentEmail(e.target.value)}
                  placeholder="Email agen"
                  className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <select
                  value={agentRole}
                  onChange={(e) => setAgentRole(e.target.value)}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                >
                  <option value="Admin & Supervisor">Admin & Supervisor</option>
                  <option value="CS Senior">CS Senior</option>
                  <option value="Sales Executive">Sales Executive</option>
                  <option value="CS Agent">CS Agent</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Agen
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F9FAFB] text-[#6B7280] border-b border-[#E5E7EB]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Agen</th>
                      <th className="px-4 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {state.agents.map((ag) => (
                      <tr key={ag.id} className="hover:bg-[#F9FAFB]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-xs font-bold text-[#15803D]">
                              {ag.avatar}
                            </div>
                            <span className="font-semibold text-[#111827]">{ag.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#4B5563]">{ag.role}</td>
                        <td className="px-4 py-3 text-[#4B5563]">{ag.email}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              ag.online ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F3F4F6] text-[#6B7280]'
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${ag.online ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'}`} />
                            {ag.online ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={state.agents.length <= 1}
                            onClick={() =>
                              onConfirm({
                                title: 'Hapus Agen',
                                message: `Hapus agen "${ag.name}" dari tim Urus Chat?`,
                                confirmLabel: 'Hapus Agen',
                                variant: 'danger',
                                onConfirm: () => onDeleteAgent(ag.id),
                              })
                            }
                            className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:opacity-40"
                            aria-label={`Hapus agen ${ag.name}`}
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
          </div>
        )}

        {/* 6. KONTAK & LABEL */}
        {activeTab === 'kontak' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Tag className="h-5 w-5 text-[#16A34A]" />
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">Manajemen Label Kontak</h3>
                  <p className="text-xs text-[#6B7280]">Kelola label segmentasi pelanggan untuk kotak masuk, kontak, dan broadcast.</p>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!labelName.trim()) return;
                  onConfirm({
                    title: editingLabel ? 'Simpan Perubahan Label' : 'Buat Label Baru',
                    message: `${editingLabel ? 'Perbarui' : 'Tambahkan'} label "${labelName.trim()}"?`,
                    confirmLabel: 'Simpan Label',
                    onConfirm: async () => {
                      if (editingLabel) {
                        await onUpdateLabel(editingLabel.id, { name: labelName.trim(), color: labelColor });
                      } else {
                        await onCreateLabel({ name: labelName.trim(), color: labelColor });
                      }
                      setEditingLabel(null);
                      setLabelName('');
                    },
                  });
                }}
                className="flex flex-wrap items-center gap-2.5"
              >
                <input
                  required
                  value={labelName}
                  onChange={(e) => setLabelName(e.target.value)}
                  placeholder="Nama label (misal: Pelanggan Prioritas)"
                  className="flex-1 min-w-[180px] rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <div className="flex items-center gap-1.5">
                  {LABEL_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setLabelColor(c)}
                      className={`h-6 w-6 rounded-full border-2 flex items-center justify-center ${
                        labelColor === c ? 'border-[#111827] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Pilih warna ${c}`}
                    >
                      {labelColor === c && <Check className="h-3 w-3 text-white" />}
                    </button>
                  ))}
                </div>
                {editingLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLabel(null);
                      setLabelName('');
                    }}
                    className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs font-medium text-[#4B5563]"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editingLabel ? 'Simpan' : 'Tambah Label'}
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {state.labels.map((lbl) => (
                  <div
                    key={lbl.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: lbl.color }} />
                      <span className="truncate text-xs font-semibold text-[#111827]">{lbl.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLabel(lbl);
                          setLabelName(lbl.name);
                          setLabelColor(lbl.color);
                        }}
                        className="rounded p-1 text-[#4B5563] hover:bg-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onConfirm({
                            title: 'Hapus Label',
                            message: `Hapus label "${lbl.name}" dari semua kontak dan percakapan?`,
                            confirmLabel: 'Hapus',
                            variant: 'danger',
                            onConfirm: () => onDeleteLabel(lbl.id),
                          })
                        }
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 7. KEAMANAN */}
        {activeTab === 'keamanan' && (
          <div className="mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-4">
              <Shield className="h-5 w-5 text-[#16A34A]" />
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Keamanan Akun & Privasi Data</h3>
                <p className="text-xs text-[#6B7280]">Lindungi workspace Urus Chat dengan autentikasi 2 langkah dan privasi nomor.</p>
              </div>
            </div>
            <div className="space-y-3">
              {[
                { key: 'twoFactor' as const, label: 'Verifikasi 2 Langkah (2FA)', desc: 'Wajibkan kode OTP saat login dari perangkat baru.' },
                { key: 'ipWhitelist' as const, label: 'Batasi Akses IP Kantor', desc: 'Izinkan login agen hanya dari daftar IP yang disetujui admin.' },
                { key: 'maskPhoneForAgent' as const, label: 'Samarkan Nomor Telepon untuk CS Baru', desc: 'Tampilkan nomor sebagai +62 812-****-7890 pada role CS Agent.' },
              ].map((s) => (
                <label key={s.key} className="flex items-start justify-between gap-4 rounded-xl border border-[#E5E7EB] p-3.5 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-[#111827]">{s.label}</div>
                    <div className="text-[11px] text-[#6B7280]">{s.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={secSettings[s.key]}
                    onChange={(e) => setSecSettings({ ...secSettings, [s.key]: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-[#16A34A]"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Simpan Pengaturan Keamanan',
                    message: 'Terapkan kebijakan keamanan baru untuk workspace Urus Chat?',
                    confirmLabel: 'Simpan Kebijakan',
                    onConfirm: () => undefined,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Pengaturan Keamanan
              </button>
            </div>
          </div>
        )}

        {/* 8. SLA */}
        {activeTab === 'sla' && (
          <div className="mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-4">
              <Clock className="h-5 w-5 text-[#16A34A]" />
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Service Level Agreement (SLA)</h3>
                <p className="text-xs text-[#6B7280]">Tetapkan target kecepatan respon pertama dan penyelesaian tiket pelanggan.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Target Respon Pertama (Menit)</label>
                <input
                  type="number"
                  min={1}
                  value={slaSettings.firstResponseTargetMin}
                  onChange={(e) => setSlaSettings({ ...slaSettings, firstResponseTargetMin: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Target Penyelesaian (Menit)</label>
                <input
                  type="number"
                  min={1}
                  value={slaSettings.resolutionTargetMin}
                  onChange={(e) => setSlaSettings({ ...slaSettings, resolutionTargetMin: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#374151]">Eskalasi Otomatis (Menit)</label>
                <input
                  type="number"
                  min={1}
                  value={slaSettings.escalateAfterMin}
                  onChange={(e) => setSlaSettings({ ...slaSettings, escalateAfterMin: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={slaSettings.notifySupervisor}
                onChange={(e) => setSlaSettings({ ...slaSettings, notifySupervisor: e.target.checked })}
                className="accent-[#16A34A]"
              />
              Kirim peringatan ke Supervisor jika SLA melewati batas
            </label>
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  title: 'Simpan Target SLA',
                  message: `Simpan target respon ${slaSettings.firstResponseTargetMin} menit & penyelesaian ${slaSettings.resolutionTargetMin} menit?`,
                  confirmLabel: 'Simpan SLA',
                  onConfirm: () => undefined,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D]"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan Pengaturan SLA
            </button>
          </div>
        )}

        {/* 9. TOPIK OBROLAN */}
        {activeTab === 'topik' && (
          <div className="mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-4">
              <Sliders className="h-5 w-5 text-[#16A34A]" />
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Topik Obrolan</h3>
                <p className="text-xs text-[#6B7280]">Klasifikasikan setiap percakapan selesai agar laporan Topik Obrolan lebih akurat.</p>
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTopicName.trim()) return;
                onConfirm({
                  title: 'Tambah Topik Obrolan',
                  message: `Tambahkan topik obrolan "${newTopicName.trim()}"?`,
                  confirmLabel: 'Tambah',
                  onConfirm: () => {
                    setTopics((prev) => [
                      ...prev,
                      {
                        id: `top-${Date.now()}`,
                        name: newTopicName.trim(),
                        color: LABEL_COLORS[prev.length % LABEL_COLORS.length],
                        count: 0,
                      },
                    ]);
                    setNewTopicName('');
                  },
                });
              }}
              className="flex gap-2"
            >
              <input
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                placeholder="Nama topik baru (misal: Permintaan Sampel)"
                className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Topik
              </button>
            </form>
            <div className="space-y-2">
              {topics.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.color }} />
                    <span className="text-xs font-semibold text-[#111827]">{t.name}</span>
                    <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] text-[#6B7280]">
                      {t.count} obrolan
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirm({
                        title: 'Hapus Topik Obrolan',
                        message: `Hapus topik "${t.name}"?`,
                        confirmLabel: 'Hapus',
                        variant: 'danger',
                        onConfirm: () => setTopics((prev) => prev.filter((x) => x.id !== t.id)),
                      })
                    }
                    className="rounded p-1 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 10. API KEY & WORKER */}
        {activeTab === 'api_key' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <GeminiUsageStrip testId="gemini-usage-api-key" workerUrl={workerUrl} requestConfirm={onConfirm} />
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#16A34A]" />
                  <h3 className="text-sm font-bold text-[#111827]">Koneksi Backend Worker Urus Chat (Port 3894)</h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    workerOnline ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {workerOnline ? '● Terhubung Langsung' : '● Mode Pratinjau Lokal'}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={workerUrlInput}
                  onChange={(e) => setWorkerUrlInput(e.target.value)}
                  placeholder="http://127.0.0.1:3894"
                  className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan URL Worker & Uji Koneksi',
                      message: `Gunakan alamat Worker "${workerUrlInput.trim()}" untuk sinkronisasi Baileys & API?`,
                      confirmLabel: 'Simpan & Hubungkan',
                      onConfirm: () => onUpdateWorkerUrl(workerUrlInput.trim()),
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Simpan & Hubungkan
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4">
              <div className="text-sm font-bold text-[#111827]">API Key Urus Chat</div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newKeyName.trim()) return;
                  onConfirm({
                    title: 'Buat API Key Baru',
                    message: `Buat API Key baru bernama "${newKeyName.trim()}"?`,
                    confirmLabel: 'Buat API Key',
                    onConfirm: () => {
                      const suffix = Math.random().toString(16).slice(2, 6);
                      setApiKeys((prev) => [
                        {
                          id: `key-${Date.now()}`,
                          name: newKeyName.trim(),
                          prefix: `uc_live_***${suffix}`,
                          createdAt: '25 Des 2026',
                          active: true,
                        },
                        ...prev,
                      ]);
                      setNewKeyName('');
                    },
                  });
                }}
                className="flex gap-2"
              >
                <input
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="Label API Key (misal: Webhook Toko Online)"
                  className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Buat Key
                </button>
              </form>
              <div className="space-y-2">
                {apiKeys.map((k) => (
                  <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="font-bold text-[#111827]">{k.name}</div>
                      <div className="font-mono text-[11px] text-[#6B7280]">{k.prefix} · Dibuat {k.createdAt}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: 'Cabut API Key',
                          message: `Cabut akses API Key "${k.name}"? Integrasi yang memakai key ini akan berhenti.`,
                          confirmLabel: 'Cabut Key',
                          variant: 'danger',
                          onConfirm: () => setApiKeys((prev) => prev.filter((x) => x.id !== k.id)),
                        })
                      }
                      className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-100"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 11. AGENT MCP & URUS AI */}
        {activeTab === 'agent_mcp' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <GeminiUsageStrip testId="gemini-usage-agent-mcp" workerUrl={workerUrl} requestConfirm={onConfirm} />
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
                <div className="flex items-center gap-2.5">
                  <Bot className="h-5 w-5 text-[#16A34A]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#111827]">Agent MCP & Urus AI Copilot</h3>
                    <p className="text-xs text-[#6B7280]">Hubungkan tool Model Context Protocol (MCP) dan konfigurasi model AI Gemini.</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    state.geminiConfigured ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {state.geminiConfigured ? '✓ Gemini Server Aktif' : 'Fallback Lokal Aktif'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">MCP Server Endpoint</label>
                  <input
                    value={mcpEndpoint}
                    onChange={(e) => setMcpEndpoint(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs font-semibold cursor-pointer">
                    <span>Aktifkan Tool Agent MCP</span>
                    <input
                      type="checkbox"
                      checked={mcpEnabled}
                      onChange={(e) => setMcpEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[#16A34A]"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">Model Utama</label>
                  <input
                    value={aiDraft.primaryModel}
                    onChange={(e) => setAiDraft({ ...aiDraft, primaryModel: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">Model Fallback</label>
                  <input
                    value={aiDraft.fallbackModel}
                    onChange={(e) => setAiDraft({ ...aiDraft, fallbackModel: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">Nama Bisnis AI</label>
                  <input
                    value={aiDraft.businessName}
                    onChange={(e) => setAiDraft({ ...aiDraft, businessName: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Instruksi Persona AI</label>
                <textarea
                  rows={3}
                  value={aiDraft.persona}
                  onChange={(e) => setAiDraft({ ...aiDraft, persona: e.target.value })}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Simpan Konfigurasi Agent MCP & AI',
                    message: `Simpan pengaturan Urus AI (${aiDraft.primaryModel}) dan endpoint MCP?`,
                    confirmLabel: 'Simpan Konfigurasi',
                    onConfirm: () => onSaveAiSettings(aiDraft),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Simpan Agent MCP & AI
              </button>
            </div>
          </div>
        )}

        {/* 12. NOTIFIKASI */}
        {activeTab === 'notifikasi' && (
          <div className="mx-auto max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-4">
              <Bell className="h-5 w-5 text-[#16A34A]" />
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Preferensi Notifikasi</h3>
                <p className="text-xs text-[#6B7280]">Pilih jenis pemberitahuan yang ingin Anda terima secara real-time.</p>
              </div>
            </div>
            <div className="space-y-3">
              {[
                { key: 'soundNewChat' as const, label: 'Suara Dering Pesan Baru', desc: 'Putar suara notifikasi ketika pesan pelanggan masuk.' },
                { key: 'browserPush' as const, label: 'Notifikasi Push Browser / PWA', desc: 'Tampilkan popup notifikasi saat tab Urus Chat di latar belakang.' },
                { key: 'waDisconnectAlert' as const, label: 'Peringatan WhatsApp Terputus', desc: 'Tampilkan banner oranye jika ada perangkat WhatsApp perlu scan ulang.' },
                { key: 'slaBreachAlert' as const, label: 'Peringatan Batas SLA', desc: 'Beri tahu supervisor saat tiket menunggu respon melebihi batas SLA.' },
                { key: 'emailDailySummary' as const, label: 'Ringkasan Harian via Email', desc: 'Kirim rekap jumlah percakapan & performa agen setiap pukul 18:00 WIB.' },
              ].map((n) => (
                <label key={n.key} className="flex items-start justify-between gap-4 rounded-xl border border-[#E5E7EB] p-3.5 cursor-pointer hover:bg-[#F9FAFB]">
                  <div>
                    <div className="text-xs font-bold text-[#111827]">{n.label}</div>
                    <div className="text-[11px] text-[#6B7280]">{n.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifSettings[n.key]}
                    onChange={(e) => setNotifSettings({ ...notifSettings, [n.key]: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-[#16A34A]"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Simpan Preferensi Notifikasi',
                    message: 'Simpan perubahan preferensi notifikasi Urus Chat?',
                    confirmLabel: 'Simpan Notifikasi',
                    onConfirm: () => undefined,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Preferensi Notifikasi
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
