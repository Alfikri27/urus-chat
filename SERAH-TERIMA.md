# Dokumen Serah Terima — Urus Chat

**Urus Chat** adalah platform Omnichannel Chat & Sales CRM bertema **Cokelat-Krem Sidiq** dengan paritas penuh fitur dan tata letak SocialChat (8 modul terpadu), didukung Backend Worker Node.js ESM (Port 3894) dan Frontend Web PWA Next.js 16.

---

## 1. Arsitektur Proyek

```text
C:\kerja\urus-chat\
├── .gitignore
├── progres.md
├── SERAH-TERIMA.md
├── secrets/                          # (gitignored)
│   ├── gemini.env                    # GEMINI_API_KEY (sudah tersedia, dibaca hanya di server)
│   └── channels.json                 # Kredensial saluran omnichannel (otomatis dibuat saat disimpan)
├── worker/                           # Backend Node.js ESM (Port 3894)
│   ├── package.json
│   ├── env.mjs                       # Loader aman gemini.env & channels.json + masking ***xxxx
│   ├── store.mjs                     # Persistence worker/data/store.json + seed bisnis Indonesia + CSV
│   ├── ai-engine.mjs                 # Gemini REST API (x-goog-api-key) + fallback lokal cerdas
│   ├── wa-manager.mjs                # Multi-WhatsApp Baileys lazy-start + QR Data URL
│   ├── server.mjs                    # HTTP REST API server (port 3894) + CORS lengkap
│   ├── start-worker.ps1              # Skrip PowerShell untuk menjalankan worker
│   └── worker.test.mjs               # 11 unit test backend (node --test)
└── app/                              # Frontend Next.js 16 + React 19 + Tailwind CSS v4 + PWA
    ├── package.json
    ├── public/
    │   ├── logo-urus-chat.svg
    │   ├── favicon.svg
    │   ├── manifest.json
    │   ├── icon-192.png
    │   ├── icon-512.png
    │   └── apple-touch-icon.png
    └── src/
        ├── app/
        │   ├── globals.css           # Palet warna Cokelat-Krem Sidiq + proteksi overflow-x
        │   ├── layout.tsx            # Metadata PWA & tema #3E2723
        │   └── page.tsx
        ├── components/
        │   ├── ConfirmModal.tsx      # Modal konfirmasi terpusat
        │   ├── UrusChatApp.tsx       # Shell navigasi 8 menu + state sinkronisasi worker/pratinjau
        │   └── modules/
        │       ├── InboxModule.tsx
        │       ├── PipelineModule.tsx
        │       ├── ContactsModule.tsx
        │       ├── CampaignsModule.tsx
        │       ├── AutomationsModule.tsx
        │       ├── TemplatesModule.tsx
        │       ├── ChannelsModule.tsx
        │       └── ReportsModule.tsx
        └── lib/
            ├── types.ts
            ├── mock-data.ts
            ├── api-client.ts
            └── urus-chat.test.ts     # 8 unit test frontend (tsx --test)
```

---

## 2. Daftar Fitur Lengkap (8 Modul SocialChat)

1. **Kotak Masuk (Unified Inbox 3-Kolom)**
   - Pencarian real-time (nama, nomor, isi pesan), tab filter (*Semua, Ruang Tunggu, Ditugaskan, Belum Dibaca, Selesai*), serta filter dropdown Saluran, Label, dan Agen.
   - Ruang chat mendukung bubble pelanggan vs agen, centang terkirim/dibaca, pesan media (gambar, dokumen, audio), pesan interaktif (tombol & daftar), dan **Catatan Internal Tim**.
   - Komposer dilengkapi toggle *Balas Pelanggan* vs *Catatan Internal*, picker *Balasan Cepat* (`/alias`), picker *Pesan Interaktif*, picker *Template WA*, tombol *Simulasi Pesan Masuk*, serta 1-klik **Saran AI Gemini**.
   - Panel kanan menampilkan profil kontak (edit + `ConfirmModal`), toggle label langsung, dan koneksi **Pipeline Lead** (Tambah ke Pipeline, Pindah Stage, set Menang/Kalah/Terbuka).
   - Di layar HP (360px & 390px), tampil 1 panel aktif per waktu (*Daftar Chat → Ruang Chat → Detail*) tanpa horizontal overflow.

2. **Pipeline (Sales CRM Kanban)**
   - Selector Pipeline + buat Pipeline baru beserta daftar stage.
   - KPI Pipeline berdasarkan rentang tanggal (*Total Lead, Open, Won, Lost, Estimasi Nilai Deal*).
   - Papan Kanban dengan scroll horizontal terkungkung di dalam container papan, mendukung pindah stage kiri/kanan/dropdown, ubah status *Open/Won/Lost*, tambah lead, dan hapus lead (`ConfirmModal`).

3. **Kontak (Kontak Terpusat & Label CRM)**
   - Pencarian kata kunci + filter Saluran + filter Label.
   - Tampilan kartu rapi di HP dan tabel rapi di desktop.
   - CRUD Kontak (`ConfirmModal`), CRUD Master Label warna (`ConfirmModal`), serta **Impor CSV & Ekspor CSV**.

4. **Kampanye (Broadcast & Siaran Terjadwal)**
   - Form kampanye: judul, saluran, muat isi dari Template WA, Include Label (`labelIds`), Exclude Label (`excludeLabelIds`) dengan hitungan target otomatis, jadwal WIB, jeda aman (detik), dan toggle **Mode Simulasi (`dryRun`)** aktif secara default.
   - Simpan Draft, Jadwalkan/Kirim, Jalankan, dan Hapus seluruhnya melalui `ConfirmModal`.

5. **Otomasi (3 Sub-Tab)**
   - **Balasan Otomatis**: mode Online & Offline terpisah, teks balasan, jadwal Jam Kerja Minggu–Sabtu zona waktu `Asia/Jakarta` (WIB).
   - **Otomasi Pesan**: otomasi pesan berurutan (*sequence* jeda detik + teks), toggle aktif/nonaktif, CRUD.
   - **Chatbot Builder**: editor flow dengan pilihan saluran, 7 jenis trigger (`chat-in`, `label`, `pipelead`, `last-message`, `last-message-customer`, `recurring`, `interactive-message`) mode `contains`/`exact`, serta 7 jenis aksi (`send-text`, `send-template`, `send-interactive`, `add-label`, `assign-agent`, `move-pipeline`, `ai-copilot`).

6. **Template (3 Sub-Tab)**
   - **Balasan Cepat**: CRUD shortcut `/alias`.
   - **Template WhatsApp API**: status approval Meta (`APPROVED`, `PENDING`, `REJECTED`), header/body/footer, dan metrik Insight (*Terkirim, Diterima, Dibaca, Diklik*).
   - **Pesan Interaktif**: tipe `button` (maks 3 tombol balas) dan `list` (sections + rows) lengkap dengan pratinjau visual bergaya WhatsApp.

7. **Saluran (Multi-WhatsApp & Omnichannel + Pengaturan AI)**
   - **Multi-WhatsApp Lokal (Baileys)**: tambah perangkat WA, tombol *Scan QR* (menampilkan QR Data URL), status koneksi, putus koneksi & hapus perangkat (`ConfirmModal`).
   - **Slot Saluran Omnichannel**: WhatsApp Cloud API, Instagram DM, Facebook Messenger, dan Webchat (disimpan di `secrets/channels.json`, selalu dimasking `***xxxx` di API).
   - **Pengaturan AI Copilot Gemini & URL Worker**: ubah model utama/fallback, nama bisnis, persona CS, serta URL backend worker kustom (default `http://127.0.0.1:3894`, otomatis fallback ke *Mode Pratinjau Lokal* bila worker tidak terjangkau).

8. **Laporan (Aktivitas & Analitik)**
   - Filter rentang tanggal, Kartu KPI (*Total Percakapan, Pesan Masuk/Keluar, Rata-rata Waktu Respons, Tiket Selesai, Konversi Pipeline*), Performa per Saluran, Performa per Agen, Laporan Pipeline (*Open/Won/Lost* + nilai), dan Insight Template WhatsApp.

---

## 3. Keamanan & Isolasi

- Port `3890`, `3891`, `3892`, `3893` dan proyek lain di `C:\kerja\` tidak disentuh.
- Backend Worker berjalan pada port khusus **`3894`**.
- `GEMINI_API_KEY` hanya dibaca di server dari `C:\kerja\urus-chat\secrets\gemini.env` (atau env var), dikirim hanya via header `x-goog-api-key`, dan tidak pernah bocor ke log maupun respons API (diverifikasi oleh unit test #1, #3, dan #11).
- Kredensial saluran omnichannel hanya disimpan di `secrets/channels.json` (gitignored) dan dimasking (`***` + 4 karakter terakhir) pada seluruh respons API.

---

## 4. Panduan Menjalankan Aplikasi

### A. Menjalankan Backend Worker (Port 3894)
```powershell
cd C:\kerja\urus-chat\worker
.\start-worker.ps1
# atau: npm start
```
Verifikasi kesehatan worker: buka `http://127.0.0.1:3894/health`.

### B. Menjalankan Frontend Web PWA
Mode development:
```powershell
cd C:\kerja\urus-chat\app
npm run dev
```
Mode production (setelah `npm run build`):
```powershell
cd C:\kerja\urus-chat\app
npm start
```
Buka di browser: `http://localhost:3000`. Jika dibuka tanpa menyalakan worker (misal dari HP atau deploy Vercel), aplikasi otomatis aktif dalam **Mode Pratinjau Lokal** sehingga seluruh 8 modul tetap 100% interaktif.

### C. Menjalankan Seluruh Pengujian & Verifikasi
```powershell
# 1. Unit test Backend Worker (11 test)
cd C:\kerja\urus-chat\worker
npm test

# 2. Typecheck Frontend TypeScript
cd C:\kerja\urus-chat\app
npx tsc --noEmit

# 3. Unit test Frontend (8 test)
npm test

# 4. Production Build Next.js 16
npm run build
```
