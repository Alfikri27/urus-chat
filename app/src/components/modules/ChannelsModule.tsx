'use client';

import React, { useState } from 'react';
import {
  Link2,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  Unplug,
} from 'lucide-react';
import type {
  AiSettings,
  AppDataState,
  ChannelCredentialsMap,
  ConfirmRequest,
} from '@/lib/types';

interface ChannelsModuleProps {
  state: AppDataState;
  workerUrl: string;
  workerOnline: boolean;
  onConfirm: (req: ConfirmRequest) => void;
  onUpdateWorkerUrl: (url: string) => Promise<void>;
  onAddWaSession: (payload: { name: string; phone: string }) => Promise<void>;
  onConnectWaSession: (id: string) => Promise<void>;
  onDisconnectWaSession: (id: string) => Promise<void>;
  onDeleteWaSession: (id: string) => Promise<void>;
  onSaveChannelCredentials: <K extends keyof ChannelCredentialsMap>(
    channelKey: K,
    patch: ChannelCredentialsMap[K]
  ) => Promise<void>;
  onSaveAiSettings: (settings: AiSettings) => Promise<void>;
}

export function ChannelsModule({
  state,
  workerUrl,
  workerOnline,
  onConfirm,
  onUpdateWorkerUrl,
  onAddWaSession,
  onConnectWaSession,
  onDisconnectWaSession,
  onDeleteWaSession,
  onSaveChannelCredentials,
  onSaveAiSettings,
}: ChannelsModuleProps) {
  const [newWaName, setNewWaName] = useState('');
  const [newWaPhone, setNewWaPhone] = useState('');
  const [activeQrSessionId, setActiveQrSessionId] = useState<string | null>(null);

  // Credential forms
  const [waCloud, setWaCloud] = useState(state.channelCredentials.whatsappCloud);
  const [igDm, setIgDm] = useState(state.channelCredentials.instagramDm);
  const [fbMsg, setFbMsg] = useState(state.channelCredentials.facebookMessenger);
  const [webchat, setWebchat] = useState(state.channelCredentials.webchat);

  // AI & Worker URL
  const [aiDraft, setAiDraft] = useState<AiSettings>(state.aiSettings);
  const [workerUrlInput, setWorkerUrlInput] = useState(workerUrl);

  const activeQrSession = state.waSessions.find((s) => s.id === activeQrSessionId) || null;

  function handleAddDevice(e: React.FormEvent) {
    e.preventDefault();
    if (!newWaName.trim()) return;
    onConfirm({
      title: 'Tambah Perangkat WhatsApp Lokal',
      message: `Tambahkan perangkat "${newWaName.trim()}" ke daftar sesi Multi-WhatsApp Baileys?`,
      confirmLabel: 'Tambah Perangkat',
      onConfirm: async () => {
        await onAddWaSession({ name: newWaName.trim(), phone: newWaPhone.trim() });
        setNewWaName('');
        setNewWaPhone('');
      },
    });
  }

  return (
    <div className="min-h-full w-full max-w-full overflow-x-hidden p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-cocoa-900">Saluran Omnichannel & Pengaturan AI</h1>
        <p className="text-xs sm:text-sm text-cocoa-600">
          Hubungkan Multi-WhatsApp Lokal (Baileys), kredensial saluran resmi terenkripsi, AI Copilot Gemini, dan URL Backend Worker.
        </p>
      </div>

      {/* Status & URL Backend Worker */}
      <div className="rounded-2xl border border-sand-300 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-caramel-600" />
            <h2 className="text-sm font-bold text-cocoa-900">Koneksi Backend Worker (Port 3894)</h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
              workerOnline
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {workerOnline ? '● Terhubung ke Worker Langsung' : '● Mode Pratinjau Lokal (Worker Offline)'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={workerUrlInput}
            onChange={(e) => setWorkerUrlInput(e.target.value)}
            placeholder="http://127.0.0.1:3894"
            className="flex-1 rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm font-mono text-cocoa-900"
          />
          <button
            type="button"
            onClick={() =>
              onConfirm({
                title: 'Simpan URL Worker & Sinkronkan',
                message: `Gunakan URL backend "${workerUrlInput.trim()}" dan uji koneksi sekarang?`,
                confirmLabel: 'Simpan & Uji',
                onConfirm: () => onUpdateWorkerUrl(workerUrlInput.trim()),
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Simpan & Hubungkan
          </button>
        </div>
        <p className="text-[11px] text-cocoa-600">
          Saat dibuka dari HP/Vercel tanpa akses ke localhost:3894, aplikasi otomatis berjalan penuh dalam Mode Pratinjau Lokal.
        </p>
      </div>

      {/* SECTION 1: MULTI-WHATSAPP LOKAL (BAILEYS) */}
      <div className="rounded-2xl border border-cream-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-cocoa-900">
                Multi-WhatsApp Lokal (Baileys QR)
              </h2>
              <p className="text-[11px] text-cocoa-600">
                Sesi disimpan terpisah di <code>worker/sessions/&lt;id&gt;</code> (gitignored).
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleAddDevice} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            required
            value={newWaName}
            onChange={(e) => setNewWaName(e.target.value)}
            placeholder="Nama perangkat (misal: WA CS Cabang 2)"
            className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
          />
          <input
            value={newWaPhone}
            onChange={(e) => setNewWaPhone(e.target.value)}
            placeholder="Nomor WA opsional (+62...)"
            className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
          >
            <Plus className="h-4 w-4" />
            Tambah Perangkat WA
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {state.waSessions.map((session) => (
            <div
              key={session.id}
              className="rounded-2xl border border-cream-200 bg-cream-50/70 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-cocoa-900">{session.name}</div>
                  <div className="text-xs text-cocoa-600">
                    {session.phone || 'Belum terhubung ke nomor'} · ID: <code>{session.id}</code>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    session.status === 'connected'
                      ? 'bg-emerald-100 text-emerald-800'
                      : session.status === 'qr' || session.status === 'connecting'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-cream-200 text-cocoa-700'
                  }`}
                >
                  {session.status}
                </span>
              </div>

              {session.lastError && (
                <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
                  {session.lastError}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setActiveQrSessionId(session.id);
                    await onConnectWaSession(session.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Scan QR
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Putus Koneksi WhatsApp',
                      message: `Putuskan koneksi sesi WhatsApp "${session.name}"? Anda perlu scan QR ulang untuk menghubungkannya kembali.`,
                      confirmLabel: 'Putus Koneksi',
                      variant: 'danger',
                      onConfirm: () => onDisconnectWaSession(session.id),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-cream-200 bg-white px-3 py-1.5 text-xs font-semibold text-cocoa-800 hover:bg-cream-100"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  Putus
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onConfirm({
                      title: 'Hapus Perangkat WhatsApp',
                      message: `Hapus perangkat "${session.name}" beserta folder sesinya?`,
                      confirmLabel: 'Hapus Perangkat',
                      variant: 'danger',
                      onConfirm: () => onDeleteWaSession(session.id),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* QR Preview Area */}
        {activeQrSession && (
          <div className="rounded-2xl border border-sand-300 bg-cream-50 p-4 flex flex-col sm:flex-row items-center gap-4">
            {activeQrSession.qrDataUrl ? (
              <img
                src={activeQrSession.qrDataUrl}
                alt={`QR WhatsApp ${activeQrSession.name}`}
                className="h-44 w-44 rounded-xl border border-cream-200 bg-white p-2"
              />
            ) : (
              <div className="flex h-44 w-44 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-sand-300 bg-white p-3 text-center">
                <QrCode className="h-12 w-12 text-caramel-500 mb-2" />
                <span className="text-[11px] font-semibold text-cocoa-800">
                  {workerOnline
                    ? 'Menunggu QR dari Baileys...'
                    : 'QR Pratinjau (Worker Lokal Belum Aktif)'}
                </span>
              </div>
            )}
            <div className="space-y-1.5 text-xs text-cocoa-700">
              <div className="text-sm font-bold text-cocoa-900">
                Scan QR untuk: {activeQrSession.name}
              </div>
              <p>1. Buka WhatsApp di ponsel Anda → Perangkat Tertaut → Tautkan Perangkat.</p>
              <p>2. Arahkan kamera ke kode QR di samping untuk menyinkronkan percakapan.</p>
              <button
                type="button"
                onClick={() => setActiveQrSessionId(null)}
                className="mt-2 rounded-lg border border-cream-200 bg-white px-3 py-1 text-xs font-semibold text-cocoa-800"
              >
                Tutup Panel QR
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: SLOT SALURAN OMNICHANNEL (MASKED SECRETS) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-caramel-600" />
          <h2 className="text-sm font-bold text-cocoa-900">
            Slot Saluran Omnichannel (Disimpan di <code>secrets/channels.json</code>, Masked di API)
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* WhatsApp Cloud API */}
          <div className="rounded-2xl border border-cream-200 bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-cocoa-900">WhatsApp Cloud API (Meta)</h3>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={waCloud.enabled}
                  onChange={(e) => setWaCloud({ ...waCloud, enabled: e.target.checked })}
                  className="accent-cocoa-800"
                />
                Aktif
              </label>
            </div>
            <input
              value={waCloud.displayNumber}
              onChange={(e) => setWaCloud({ ...waCloud, displayNumber: e.target.value })}
              placeholder="Nomor Tampil (+62...)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={waCloud.phoneNumberId}
                onChange={(e) => setWaCloud({ ...waCloud, phoneNumberId: e.target.value })}
                placeholder="Phone Number ID"
                className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
              />
              <input
                value={waCloud.wabaId}
                onChange={(e) => setWaCloud({ ...waCloud, wabaId: e.target.value })}
                placeholder="WABA ID"
                className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="password"
              value={waCloud.accessToken}
              onChange={(e) => setWaCloud({ ...waCloud, accessToken: e.target.value })}
              placeholder="Access Token (tersimpan aman, tampil ***xxxx)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              type="password"
              value={waCloud.verifyToken}
              onChange={(e) => setWaCloud({ ...waCloud, verifyToken: e.target.value })}
              placeholder="Webhook Verify Token"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  title: 'Simpan Kredensial WhatsApp Cloud API',
                  message:
                    'Simpan konfigurasi WhatsApp Cloud API ke secrets/channels.json? Token akan otomatis dimasking di respons API.',
                  confirmLabel: 'Simpan Kredensial',
                  onConfirm: () => onSaveChannelCredentials('whatsappCloud', waCloud),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan WA Cloud API
            </button>
          </div>

          {/* Instagram DM */}
          <div className="rounded-2xl border border-cream-200 bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-cocoa-900">Instagram DM Official</h3>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={igDm.enabled}
                  onChange={(e) => setIgDm({ ...igDm, enabled: e.target.checked })}
                  className="accent-cocoa-800"
                />
                Aktif
              </label>
            </div>
            <input
              value={igDm.username}
              onChange={(e) => setIgDm({ ...igDm, username: e.target.value })}
              placeholder="Username IG (@bisnis)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              value={igDm.accountId}
              onChange={(e) => setIgDm({ ...igDm, accountId: e.target.value })}
              placeholder="Instagram Business Account ID"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              type="password"
              value={igDm.accessToken}
              onChange={(e) => setIgDm({ ...igDm, accessToken: e.target.value })}
              placeholder="IG Graph Access Token"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  title: 'Simpan Kredensial Instagram DM',
                  message: 'Simpan kredensial Instagram DM secara aman ke secrets/channels.json?',
                  confirmLabel: 'Simpan Kredensial',
                  onConfirm: () => onSaveChannelCredentials('instagramDm', igDm),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan Instagram DM
            </button>
          </div>

          {/* Facebook Messenger */}
          <div className="rounded-2xl border border-cream-200 bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-cocoa-900">Facebook Messenger</h3>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={fbMsg.enabled}
                  onChange={(e) => setFbMsg({ ...fbMsg, enabled: e.target.checked })}
                  className="accent-cocoa-800"
                />
                Aktif
              </label>
            </div>
            <input
              value={fbMsg.pageName}
              onChange={(e) => setFbMsg({ ...fbMsg, pageName: e.target.value })}
              placeholder="Nama Halaman Facebook"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              value={fbMsg.pageId}
              onChange={(e) => setFbMsg({ ...fbMsg, pageId: e.target.value })}
              placeholder="Facebook Page ID"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              type="password"
              value={fbMsg.pageAccessToken}
              onChange={(e) => setFbMsg({ ...fbMsg, pageAccessToken: e.target.value })}
              placeholder="Page Access Token"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  title: 'Simpan Kredensial Facebook Messenger',
                  message: 'Simpan konfigurasi Facebook Messenger ke secrets/channels.json?',
                  confirmLabel: 'Simpan Kredensial',
                  onConfirm: () => onSaveChannelCredentials('facebookMessenger', fbMsg),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan FB Messenger
            </button>
          </div>

          {/* Webchat */}
          <div className="rounded-2xl border border-cream-200 bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-cocoa-900">Webchat Widget</h3>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={webchat.enabled}
                  onChange={(e) => setWebchat({ ...webchat, enabled: e.target.checked })}
                  className="accent-cocoa-800"
                />
                Aktif
              </label>
            </div>
            <input
              value={webchat.widgetTitle}
              onChange={(e) => setWebchat({ ...webchat, widgetTitle: e.target.value })}
              placeholder="Judul Widget Webchat"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              value={webchat.allowedOrigins}
              onChange={(e) => setWebchat({ ...webchat, allowedOrigins: e.target.value })}
              placeholder="Domain diizinkan (https://...)"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <input
              type="password"
              value={webchat.webhookSecret}
              onChange={(e) => setWebchat({ ...webchat, webhookSecret: e.target.value })}
              placeholder="Webhook Secret"
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  title: 'Simpan Pengaturan Webchat',
                  message: 'Simpan konfigurasi saluran Webchat Widget?',
                  confirmLabel: 'Simpan Webchat',
                  onConfirm: () => onSaveChannelCredentials('webchat', webchat),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan Webchat
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 3: PENGATURAN AI COPILOT GEMINI */}
      <div className="rounded-2xl border border-sand-300 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-caramel-500" />
            <div>
              <h2 className="text-sm font-bold text-cocoa-900">Pengaturan AI Copilot Gemini</h2>
              <p className="text-[11px] text-cocoa-600">
                API Key dimuat aman dari <code>secrets/gemini.env</code> di server via header{' '}
                <code>x-goog-api-key</code> (tidak pernah ditampilkan di UI/API).
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
              state.geminiConfigured
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {state.geminiConfigured
              ? '✓ Kunci Gemini Terkonfigurasi di Server'
              : 'Fallback Cerdas Lokal Aktif'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-cocoa-800 mb-1">Model Utama</label>
            <input
              value={aiDraft.primaryModel}
              onChange={(e) => setAiDraft({ ...aiDraft, primaryModel: e.target.value })}
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cocoa-800 mb-1">Model Fallback</label>
            <input
              value={aiDraft.fallbackModel}
              onChange={(e) => setAiDraft({ ...aiDraft, fallbackModel: e.target.value })}
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cocoa-800 mb-1">Nama Bisnis</label>
            <input
              value={aiDraft.businessName}
              onChange={(e) => setAiDraft({ ...aiDraft, businessName: e.target.value })}
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-cocoa-800 mb-1">
            Persona & Instruksi Bisnis AI Copilot
          </label>
          <textarea
            rows={3}
            value={aiDraft.persona}
            onChange={(e) => setAiDraft({ ...aiDraft, persona: e.target.value })}
            className="w-full rounded-xl border border-cream-200 bg-cream-50 p-3 text-xs sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-cocoa-800">
            <input
              type="checkbox"
              checked={aiDraft.enabled}
              onChange={(e) => setAiDraft({ ...aiDraft, enabled: e.target.checked })}
              className="h-4 w-4 accent-cocoa-800"
            />
            Aktifkan Saran Balasan AI Gemini di Kotak Masuk
          </label>

          <button
            type="button"
            onClick={() =>
              onConfirm({
                title: 'Simpan Pengaturan AI Gemini',
                message: `Simpan persona bisnis dan konfigurasi model (${aiDraft.primaryModel})?`,
                confirmLabel: 'Simpan Pengaturan AI',
                onConfirm: () => onSaveAiSettings(aiDraft),
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-cream-50 hover:bg-cocoa-900"
          >
            <Save className="h-4 w-4" />
            Simpan Pengaturan AI
          </button>
        </div>
      </div>
    </div>
  );
}
