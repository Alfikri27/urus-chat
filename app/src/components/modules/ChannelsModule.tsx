'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import React, { useEffect, useState } from 'react';
import {
  Globe,
  Instagram,
  Link2,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  QrCode,
  Save,
  Send,
  Trash2,
  Unplug,
  X,
} from 'lucide-react';
import type {
  AppDataState,
  ChannelCredentialsMap,
  ConfirmRequest,
} from '@/lib/types';
import { formatWibDateShort, getInitials } from '@/lib/mock-data';

interface ChannelsModuleProps {
  state: AppDataState;
  workerUrl: string;
  workerOnline: boolean;
  onConfirm: (req: ConfirmRequest) => void;
  onAddWaSession: (payload: { name: string; phone: string }) => Promise<void>;
  onConnectWaSession: (id: string) => Promise<void>;
  onDisconnectWaSession: (id: string) => Promise<void>;
  onDeleteWaSession: (id: string) => Promise<void>;
  onSaveChannelCredentials: <K extends keyof ChannelCredentialsMap>(
    channelKey: K,
    patch: NonNullable<ChannelCredentialsMap[K]>
  ) => Promise<void>;
}

type ChannelCardKey =
  | 'linkchat'
  | 'webchat'
  | 'whatsapp'
  | 'whatsapp_api'
  | 'messenger'
  | 'instagram'
  | 'telegram'
  | 'gmail';

export function ChannelsModule({
  state,
  workerUrl,
  workerOnline,
  onConfirm,
  onAddWaSession,
  onConnectWaSession,
  onDisconnectWaSession,
  onDeleteWaSession,
  onSaveChannelCredentials,
}: ChannelsModuleProps) {
  const [subMenu, setSubMenu] = useState<'channel' | 'training'>('channel');
  const [activeTab, setActiveTab] = useState<'channel' | 'app'>('channel');
  const [activeModal, setActiveModal] = useState<ChannelCardKey | null>(null);

  // WA Baileys state
  const [newWaName, setNewWaName] = useState('');
  const [newWaPhone, setNewWaPhone] = useState('');
  const [activeQrSessionId, setActiveQrSessionId] = useState<string | null>(null);
  useBackLayer(activeModal !== null, () => setActiveModal(null));

  // Channel credentials state
  const [waCloud, setWaCloud] = useState(state.channelCredentials.whatsappCloud);
  const [igDm, setIgDm] = useState(state.channelCredentials.instagramDm);
  const [fbMsg, setFbMsg] = useState(state.channelCredentials.facebookMessenger);
  const [webchat, setWebchat] = useState(state.channelCredentials.webchat);
  const [linkchat, setLinkchat] = useState(
    state.channelCredentials.linkchat || {
      enabled: false,
      slug: 'uruschat-store',
      greeting: 'Halo! Klik di sini untuk mulai chat bersama tim Urus Chat.',
      apiKey: '',
    }
  );
  const [telegram, setTelegram] = useState(
    state.channelCredentials.telegram || {
      enabled: false,
      botUsername: '@uruschat_bot',
      accessToken: '',
    }
  );
  const [gmail, setGmail] = useState(
    state.channelCredentials.gmail || {
      enabled: false,
      email: 'support@uruschat.id',
      appSecret: '',
    }
  );

  // Training Nomor state
  const [trainingActive, setTrainingActive] = useState(false);
  const [trainingDailyLimit, setTrainingDailyLimit] = useState(30);

  // Siapkan QR live: saat modal WhatsApp dibuka, mulai sesi yang belum tersambung dan tampilkan QR.
  useEffect(() => {
    if (activeModal !== 'whatsapp' || !workerOnline) return;
    const target = state.waSessions.find((s) => s.status !== 'connected');
    if (!target) return;
    setActiveQrSessionId(target.id);
    if (target.status === 'disconnected') {
      void onConnectWaSession(target.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModal, workerOnline]);

  const activeQrSession = state.waSessions.find((s) => s.id === activeQrSessionId) || null;

  const cards: Array<{
    key: ChannelCardKey;
    title: string;
    desc: string;
    count: number;
    iconBg: string;
    icon: React.ComponentType<{ className?: string }>;
    blueDot?: boolean;
  }> = [
    {
      key: 'linkchat',
      title: 'Linkchat',
      desc: 'Mulailah berkomunikasi dengan pelanggan Anda melalui Linkchat',
      count: linkchat.enabled ? 1 : 0,
      iconBg: 'bg-[#16A34A] text-white',
      icon: Link2,
    },
    {
      key: 'webchat',
      title: 'Webchat',
      desc: 'Mulailah berkomunikasi dengan pelanggan Anda melalui Webchat',
      count: webchat.enabled ? 1 : state.channels.filter((c) => c.type === 'webchat').length,
      iconBg: 'bg-[#0284C7] text-white',
      icon: Globe,
    },
    {
      key: 'whatsapp',
      title: 'WhatsApp',
      desc: 'Mulailah berkomunikasi dengan pelanggan Anda melalui WhatsApp',
      count: state.waSessions.length,
      iconBg: 'bg-[#22C55E] text-white',
      icon: MessageCircle,
      blueDot: true,
    },
    {
      key: 'whatsapp_api',
      title: 'WhatsApp API',
      desc: 'Mulailah berkomunikasi dengan pelanggan Anda melalui WhatsApp API',
      count: waCloud.enabled ? 1 : 0,
      iconBg: 'bg-[#15803D] text-white',
      icon: MessageSquare,
    },
    {
      key: 'messenger',
      title: 'Messenger',
      desc: 'Mulailah berkomunikasi dengan pelanggan Anda melalui Messenger',
      count: fbMsg.enabled ? 1 : 0,
      iconBg: 'bg-[#2563EB] text-white',
      icon: MessageCircle,
    },
    {
      key: 'instagram',
      title: 'Instagram',
      desc: 'Mulailah berkomunikasi dengan pelanggan Anda melalui Instagram',
      count: igDm.enabled ? 1 : 0,
      iconBg: 'bg-gradient-to-tr from-[#F59E0B] via-[#EC4899] to-[#8B5CF6] text-white',
      icon: Instagram,
    },
    {
      key: 'telegram',
      title: 'Telegram',
      desc: 'Mulailah berkomunikasi dengan pelanggan Anda melalui Telegram',
      count: telegram.enabled ? 1 : 0,
      iconBg: 'bg-[#0EA5E9] text-white',
      icon: Send,
    },
    {
      key: 'gmail',
      title: 'Gmail',
      desc: 'Hubungkan akun Gmail untuk mengelola email langsung dari Urus Chat.',
      count: gmail.enabled ? 1 : 0,
      iconBg: 'bg-red-50 text-red-600 border border-red-200',
      icon: Mail,
    },
  ];

  function handleAddDevice(e: React.FormEvent) {
    e.preventDefault();
    if (!newWaName.trim()) return;
    onConfirm({
      title: 'Tambah Perangkat WhatsApp',
      message: `Tambahkan perangkat "${newWaName.trim()}" untuk dipasangkan via QR Baileys (Worker 3894)?`,
      confirmLabel: 'Tambah Perangkat',
      onConfirm: async () => {
        await onAddWaSession({ name: newWaName.trim(), phone: newWaPhone.trim() });
        setNewWaName('');
        setNewWaPhone('');
      },
    });
  }

  return (
    <div className="flex min-h-full w-full max-w-full flex-col md:flex-row bg-[#F3F4F6]">
      {/* SUB-SIDEBAR PERSIS INTEGRASI AKUN SOCIALCHAT (sc-08-integrasi.png) */}
      <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-white">
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-xs font-bold text-[#16A34A]">Integrasi Akun</h2>
        </div>
        <nav className="flex md:flex-col gap-1 px-3 pb-3 md:pb-6" aria-label="Menu Integrasi Akun">
          <button
            type="button"
            onClick={() => setSubMenu('channel')}
            className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${
              subMenu === 'channel'
                ? 'bg-[#F0FDF4] font-bold text-[#16A34A]'
                : 'font-medium text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            <span>Integrasi Channel</span>
            <span className="h-2 w-2 rounded-full bg-[#3B82F6]" />
          </button>
          <button
            type="button"
            onClick={() => setSubMenu('training')}
            className={`rounded-lg px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${
              subMenu === 'training'
                ? 'bg-[#F0FDF4] font-bold text-[#16A34A]'
                : 'font-medium text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            Training Nomor
          </button>
        </nav>
      </aside>

      {/* MAIN CONTENT */}
      <div className="min-w-0 flex-1 bg-white p-4 sm:p-6 space-y-5">
        {subMenu === 'channel' ? (
          <>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-[#111827]">Integrasi dan Koneksi App</h1>
              <p className="mt-1 text-xs text-[#6B7280]">
                Kelola dan hubungkan berbagai channel komunikasi serta aplikasi pihak ketiga dalam satu tempat.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('channel')}
                  className={`border-b-2 pb-3 text-xs sm:text-[13px] font-semibold transition-colors ${
                    activeTab === 'channel'
                      ? 'border-[#16A34A] text-[#16A34A]'
                      : 'border-transparent text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Integrasi Channel
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('app')}
                  className={`border-b-2 pb-3 text-xs sm:text-[13px] font-semibold transition-colors ${
                    activeTab === 'app'
                      ? 'border-[#16A34A] text-[#16A34A]'
                      : 'border-transparent text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Integrasi App
                </button>
              </div>
            </div>

            {activeTab === 'channel' ? (
              /* GRID 8 KARTU CHANNEL (PERSIS sc-08-integrasi.png) */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {cards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.key}
                      className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4 hover:border-[#16A34A]/60 hover:shadow-xs transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="relative">
                          <div
                            className={`flex h-10 w-10 items-center justify-center rounded-full ${card.iconBg}`}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          {card.blueDot && (
                            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#3B82F6]" />
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveModal(card.key)}
                            className="rounded-lg bg-[#F3F4F6] px-2.5 py-1.5 text-[11px] font-semibold text-[#374151] hover:bg-[#E5E7EB] transition-colors"
                          >
                            Lihat Integrasi ({card.count})
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveModal(card.key)}
                            aria-label={`Tambah integrasi ${card.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#86EFAC] text-[#16A34A] hover:bg-[#F0FDF4]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-[#111827]">{card.title}</h3>
                        <p className="text-xs text-[#6B7280] leading-relaxed">{card.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* INTEGRASI APP TAB */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { name: 'Webhook Urus Chat', desc: 'Kirim event pesan & lead secara real-time ke server Anda.', connected: true },
                  { name: 'Google Sheets Sync', desc: 'Sinkronisasi otomatis kontak & lead baru ke spreadsheet.', connected: false },
                  { name: 'WooCommerce / Shopify', desc: 'Tarik status pesanan & kirim notifikasi resi via WhatsApp.', connected: false },
                ].map((app) => (
                  <div key={app.name} className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#111827]">{app.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          app.connected ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}
                      >
                        {app.connected ? 'Aktif' : 'Belum Terhubung'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B7280]">{app.desc}</p>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: `Hubungkan ${app.name}`,
                          message: `Aktifkan integrasi aplikasi "${app.name}" pada workspace Urus Chat?`,
                          confirmLabel: 'Hubungkan',
                          onConfirm: () => undefined,
                        })
                      }
                      className="rounded-lg border border-[#16A34A] px-3 py-1.5 text-xs font-semibold text-[#16A34A] hover:bg-[#F0FDF4]"
                    >
                      Konfigurasi App
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          /* TRAINING NOMOR */
          <div className="max-w-3xl space-y-4">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-[#111827]">Training Nomor WhatsApp</h1>
              <p className="mt-1 text-xs text-[#6B7280]">
                Tingkatkan reputasi nomor WhatsApp baru secara bertahap agar aman untuk pengiriman broadcast.
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-[#111827]">Auto Warm-Up Nomor</div>
                  <div className="text-xs text-[#6B7280]">
                    Status Worker: {workerOnline ? `Terhubung (${workerUrl})` : 'Mode Pratinjau Lokal'}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={trainingActive}
                    onChange={(e) => setTrainingActive(e.target.checked)}
                    className="h-4 w-4 accent-[#16A34A]"
                  />
                  Aktifkan
                </label>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Batas Pesan Harian Warm-Up
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={trainingDailyLimit}
                  onChange={(e) => setTrainingDailyLimit(Number(e.target.value))}
                  className="w-40 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    title: 'Simpan Pengaturan Training Nomor',
                    message: `Simpan jadwal training nomor dengan batas ${trainingDailyLimit} pesan/hari?`,
                    confirmLabel: 'Simpan',
                    onConfirm: () => undefined,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Pengaturan Training
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL KONFIGURASI CHANNEL & QR PAIRING WA WORKER 3894 */}
      {activeModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">
                  Integrasi {cards.find((c) => c.key === activeModal)?.title}
                </h3>
                <p className="text-[11px] text-[#6B7280]">
                  Worker Port 3894: {workerOnline ? `Terhubung (${workerUrl})` : 'Mode Pratinjau Lokal'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* WHATSAPP BAILEYS QR PAIRING */}
            {activeModal === 'whatsapp' && (
              <div className="space-y-4">
                <form onSubmit={handleAddDevice} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    required
                    value={newWaName}
                    onChange={(e) => setNewWaName(e.target.value)}
                    placeholder="Nama perangkat (misal: WA CS 2)"
                    className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                  />
                  <input
                    value={newWaPhone}
                    onChange={(e) => setNewWaPhone(e.target.value)}
                    placeholder="Nomor WA (+62...)"
                    className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#16A34A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah WA
                  </button>
                </form>

                <div className="space-y-2.5">
                  {state.waSessions.map((session) => {
                    const connected = session.status === 'connected';
                    const displayName = session.profileName || session.name;
                    return (
                      <div
                        key={session.id}
                        className={`rounded-[12px] border p-3.5 ${
                          connected
                            ? 'border-[#BBF7D0] bg-[#F9FAFB]'
                            : 'border-[#E5E7EB] bg-[#F9FAFB]'
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex min-w-0 items-start gap-3">
                            {connected ? (
                              session.profilePicUrl ? (
                                <img
                                  src={session.profilePicUrl}
                                  alt={displayName}
                                  className="h-12 w-12 shrink-0 rounded-full object-cover border border-[#BBF7D0]"
                                />
                              ) : (
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-xs font-bold text-[#16A34A]">
                                  {getInitials(displayName)}
                                </div>
                              )
                            ) : null}
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="text-xs font-bold text-[#111827]">{session.name}</div>
                                {connected ? (
                                  <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#16A34A]">
                                    Terhubung
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-bold uppercase text-[#6B7280]">
                                    {session.status === 'connecting' ? 'Menyambung' : session.status === 'qr' ? 'Scan QR' : 'Terputus'}
                                  </span>
                                )}
                              </div>
                              {connected ? (
                                <div className="space-y-0.5 text-[11px] text-[#4B5563]">
                                  <div>Nama profil WA: {session.profileName || '-'}</div>
                                  <div>Nomor WA: {session.phone || '-'}</div>
                                  <div>
                                    Tersambung sejak{' '}
                                    {session.connectedSince ? formatWibDateShort(session.connectedSince) : '-'}
                                  </div>
                                  <div>Worker Port {session.workerPort || 3894}</div>
                                </div>
                              ) : (
                                <div className="text-[11px] text-[#6B7280]">
                                  {session.phone || 'Belum terhubung'}
                                  {session.lastError ? (
                                    <div className="mt-1 text-[#B91C1C]">{session.lastError}</div>
                                  ) : null}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {!connected ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  setActiveQrSessionId(session.id);
                                  await onConnectWaSession(session.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#15803D]"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                Scan QR
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                onConfirm({
                                  title: 'Putus Koneksi WhatsApp',
                                  message: `Putuskan sesi "${session.name}"? Anda perlu scan ulang QR untuk menghubungkan kembali.`,
                                  confirmLabel: 'Putus',
                                  variant: 'danger',
                                  onConfirm: () => onDisconnectWaSession(session.id),
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#374151]"
                            >
                              <Unplug className="h-3.5 w-3.5" />
                              Putus
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onConfirm({
                                  title: 'Hapus Perangkat WhatsApp',
                                  message: `Hapus perangkat "${session.name}" secara permanen?`,
                                  confirmLabel: 'Hapus',
                                  variant: 'danger',
                                  onConfirm: () => onDeleteWaSession(session.id),
                                })
                              }
                              className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {activeQrSession && activeQrSession.status !== 'connected' && (
                  <div className="flex flex-col sm:flex-row items-center gap-4 rounded-[12px] border border-[#BBF7D0] bg-[#F0FDF4] p-4">
                    {activeQrSession.qrDataUrl ? (
                      <img
                        src={activeQrSession.qrDataUrl}
                        alt={`QR ${activeQrSession.name}`}
                        className="h-40 w-40 rounded-lg border border-[#E5E7EB] bg-white p-2"
                      />
                    ) : (
                      <div className="flex h-40 w-40 shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-[#86EFAC] bg-white p-3 text-center">
                        <QrCode className="h-10 w-10 text-[#16A34A] mb-1.5" />
                        <span className="text-[11px] font-semibold text-[#111827]">
                          {workerOnline ? 'Menunggu QR Baileys...' : 'Aktifkan Worker 3894 untuk QR'}
                        </span>
                      </div>
                    )}
                    <div className="space-y-1 text-xs text-[#374151]">
                      <div className="font-bold text-[#111827]">Scan QR: {activeQrSession.name}</div>
                      <p>1. Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat.</p>
                      <p>2. Arahkan kamera HP ke QR Code di samping.</p>
                      {activeQrSession.lastError ? (
                        <p className="text-[#B91C1C]">{activeQrSession.lastError}</p>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* WHATSAPP API */}
            {activeModal === 'whatsapp_api' && (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={waCloud.enabled}
                    onChange={(e) => setWaCloud({ ...waCloud, enabled: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Aktifkan WhatsApp Cloud API (Meta)
                </label>
                <input
                  value={waCloud.displayNumber}
                  onChange={(e) => setWaCloud({ ...waCloud, displayNumber: e.target.value })}
                  placeholder="Nomor Tampil (+62...)"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={waCloud.phoneNumberId}
                    onChange={(e) => setWaCloud({ ...waCloud, phoneNumberId: e.target.value })}
                    placeholder="Phone Number ID"
                    className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                  />
                  <input
                    value={waCloud.wabaId}
                    onChange={(e) => setWaCloud({ ...waCloud, wabaId: e.target.value })}
                    placeholder="WABA ID"
                    className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="password"
                  value={waCloud.accessToken}
                  onChange={(e) => setWaCloud({ ...waCloud, accessToken: e.target.value })}
                  placeholder="Access Token"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan WhatsApp Cloud API',
                      message: 'Simpan kredensial WhatsApp Cloud API ke Urus Chat?',
                      confirmLabel: 'Simpan',
                      onConfirm: async () => {
                        await onSaveChannelCredentials('whatsappCloud', waCloud);
                        setActiveModal(null);
                      },
                    })
                  }
                  className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  Simpan WhatsApp API
                </button>
              </div>
            )}

            {/* INSTAGRAM */}
            {activeModal === 'instagram' && (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={igDm.enabled}
                    onChange={(e) => setIgDm({ ...igDm, enabled: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Aktifkan Instagram DM
                </label>
                <input
                  value={igDm.username}
                  onChange={(e) => setIgDm({ ...igDm, username: e.target.value })}
                  placeholder="Username (@bisnis)"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  value={igDm.accountId}
                  onChange={(e) => setIgDm({ ...igDm, accountId: e.target.value })}
                  placeholder="Instagram Business Account ID"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={igDm.accessToken}
                  onChange={(e) => setIgDm({ ...igDm, accessToken: e.target.value })}
                  placeholder="IG Access Token"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan Instagram DM',
                      message: 'Simpan kredensial Instagram DM?',
                      confirmLabel: 'Simpan',
                      onConfirm: async () => {
                        await onSaveChannelCredentials('instagramDm', igDm);
                        setActiveModal(null);
                      },
                    })
                  }
                  className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  Simpan Instagram
                </button>
              </div>
            )}

            {/* MESSENGER */}
            {activeModal === 'messenger' && (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={fbMsg.enabled}
                    onChange={(e) => setFbMsg({ ...fbMsg, enabled: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Aktifkan Facebook Messenger
                </label>
                <input
                  value={fbMsg.pageName}
                  onChange={(e) => setFbMsg({ ...fbMsg, pageName: e.target.value })}
                  placeholder="Nama Halaman Facebook"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  value={fbMsg.pageId}
                  onChange={(e) => setFbMsg({ ...fbMsg, pageId: e.target.value })}
                  placeholder="Facebook Page ID"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={fbMsg.pageAccessToken}
                  onChange={(e) => setFbMsg({ ...fbMsg, pageAccessToken: e.target.value })}
                  placeholder="Page Access Token"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan Facebook Messenger',
                      message: 'Simpan kredensial Facebook Messenger?',
                      confirmLabel: 'Simpan',
                      onConfirm: async () => {
                        await onSaveChannelCredentials('facebookMessenger', fbMsg);
                        setActiveModal(null);
                      },
                    })
                  }
                  className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  Simpan Messenger
                </button>
              </div>
            )}

            {/* WEBCHAT */}
            {activeModal === 'webchat' && (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={webchat.enabled}
                    onChange={(e) => setWebchat({ ...webchat, enabled: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Aktifkan Webchat Widget
                </label>
                <input
                  value={webchat.widgetTitle}
                  onChange={(e) => setWebchat({ ...webchat, widgetTitle: e.target.value })}
                  placeholder="Judul Widget Webchat"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  value={webchat.allowedOrigins}
                  onChange={(e) => setWebchat({ ...webchat, allowedOrigins: e.target.value })}
                  placeholder="Domain diizinkan (https://...)"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan Webchat Widget',
                      message: 'Simpan konfigurasi saluran Webchat?',
                      confirmLabel: 'Simpan',
                      onConfirm: async () => {
                        await onSaveChannelCredentials('webchat', webchat);
                        setActiveModal(null);
                      },
                    })
                  }
                  className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  Simpan Webchat
                </button>
              </div>
            )}

            {/* LINKCHAT */}
            {activeModal === 'linkchat' && (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={linkchat.enabled}
                    onChange={(e) => setLinkchat({ ...linkchat, enabled: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Aktifkan Linkchat Urus Chat
                </label>
                <input
                  value={linkchat.slug}
                  onChange={(e) => setLinkchat({ ...linkchat, slug: e.target.value })}
                  placeholder="Slug URL (uruschat.id/c/toko-anda)"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  value={linkchat.greeting}
                  onChange={(e) => setLinkchat({ ...linkchat, greeting: e.target.value })}
                  placeholder="Pesan sapaan Linkchat"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan Linkchat',
                      message: 'Simpan konfigurasi saluran Linkchat?',
                      confirmLabel: 'Simpan',
                      onConfirm: async () => {
                        await onSaveChannelCredentials('linkchat', linkchat);
                        setActiveModal(null);
                      },
                    })
                  }
                  className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  Simpan Linkchat
                </button>
              </div>
            )}

            {/* TELEGRAM */}
            {activeModal === 'telegram' && (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={telegram.enabled}
                    onChange={(e) => setTelegram({ ...telegram, enabled: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Aktifkan Telegram Bot
                </label>
                <input
                  value={telegram.botUsername}
                  onChange={(e) => setTelegram({ ...telegram, botUsername: e.target.value })}
                  placeholder="Username Bot (@nama_bot)"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={telegram.accessToken}
                  onChange={(e) => setTelegram({ ...telegram, accessToken: e.target.value })}
                  placeholder="BotFather Token"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan Telegram Bot',
                      message: 'Simpan kredensial Telegram Bot?',
                      confirmLabel: 'Simpan',
                      onConfirm: async () => {
                        await onSaveChannelCredentials('telegram', telegram);
                        setActiveModal(null);
                      },
                    })
                  }
                  className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  Simpan Telegram
                </button>
              </div>
            )}

            {/* GMAIL */}
            {activeModal === 'gmail' && (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={gmail.enabled}
                    onChange={(e) => setGmail({ ...gmail, enabled: e.target.checked })}
                    className="accent-[#16A34A]"
                  />
                  Aktifkan Integrasi Gmail
                </label>
                <input
                  type="email"
                  value={gmail.email}
                  onChange={(e) => setGmail({ ...gmail, email: e.target.value })}
                  placeholder="Alamat Gmail bisnis"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={gmail.appSecret}
                  onChange={(e) => setGmail({ ...gmail, appSecret: e.target.value })}
                  placeholder="App Password / OAuth Secret"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Simpan Integrasi Gmail',
                      message: 'Hubungkan akun Gmail ini ke Urus Chat?',
                      confirmLabel: 'Simpan',
                      onConfirm: async () => {
                        await onSaveChannelCredentials('gmail', gmail);
                        setActiveModal(null);
                      },
                    })
                  }
                  className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  Simpan Gmail
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
