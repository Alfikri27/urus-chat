# Serah Terima Proyek — Urus Chat (v2)

**Urus Chat** adalah platform Omnichannel Chat & CRM Web PWA + Backend Worker port `3894` dengan paritas 100% tampilan, navigasi, dan seluruh fungsi SocialChat (9 menu utama), dibangun lewat Antigravity CLI.

## 9 Menu Utama
1. **Pesan (Inbox 3-Kolom):** Daftar chat (Semua/Belum dibaca/Belum dibalas/Ruang Tunggu/Selesai), layar onboarding + grid channel, ruang chat `#ECEFF1` + bubble keluar hijau mint + Catatan Internal + `/shortcut` balas cepat + Pesan Interaktif + Saran AI Gemini, serta panel detail kontak & Pipelead.
2. **Pipelead:** Toolbar `+ Tambah Lead`, `Export CSV`, filter periode, pemilih pipeline, KPI, dan papan Kanban per stage.
3. **Chatbot Automation:** Submenu `Chatbot AI` (**Urus AI** Gemini `gemini-3.5-flash-lite` + live preview chat) & `Chatbot Builder`.
4. **Kontak (`List Kontak`):** Pencarian, filter, `CSV ↓` impor/ekspor, `Kontak Google`, tabel 13 kolom lengkap + `Aksi Kontak`.
5. **Kampanye:** Submenu `Broadcast` (include/exclude label, jadwal WIB, `dryRun`), `Pesan Otomatis`, dan `Pesan Interaktif` (tombol/daftar).
6. **WhatsApp API:** 4 tab (`Template Pesan`, `Billing & Tagihan`, `Status Integrasi`, `Health Status`) + Balasan Cepat (`/shortcut`).
7. **Laporan:** 10 submenu laporan, box `Summary` 7 kartu KPI (4+3), dan `Rincian Percakapan` grafik multi-seri.
8. **Integrasi Akun:** Submenu `Integrasi Channel` & `Training Nomor`, 8 kartu channel (`Linkchat`, `Webchat`, `WhatsApp` QR Baileys, `WhatsApp API`, `Messenger`, `Instagram`, `Telegram`, `Gmail`).
9. **Pengaturan:** 12 submenu (`Akun`, `Pesan`, `Paket & Pembayaran`, `Otomatisasi` jam kerja WIB, `Agen`, `Kontak`/Label, `Keamanan`, `SLA`, `Topik Obrolan`, `API Key` Gemini & Worker 3894, `Agent MCP`, `Notifikasi`).

## Keamanan & Kepatuhan
- `ConfirmModal` wajib sebelum setiap aksi hapus, edit/simpan, kirim broadcast, dan putus koneksi.
- Kunci API & sesi WA hanya di `secrets/` dan `worker/sessions/` (gitignored, masked di API, tidak pernah dicetak).
- Deploy Live: `https://urus-chat.vercel.app` (Vercel tim `sidiq-grup`) · Repo: `https://github.com/Alfikri27/urus-chat`.

## [28 Des 2026 14:46 WIB] Pemakaian API Gemini

- Di bagian atas Inbox (Saran AI Gemini), Chatbot AI, Pengaturan API Key, dan Agent MCP tampil token terpakai, biaya sebenarnya Rp0 selama gratis, perkiraan setara tarif berbayar berlabel hanya perkiraan, dan **API Gemini: gratis**.
- Tombol Info detail: model, token input/output/thinking/cache, pemakaian per fitur, hari ini dan total, tarif, waktu WIB, verifikasi 28 Des 2026 Google AI Studio Free tier akun sabaksentrals, serta perubahan tarif bila ada.
- Angka berasal dari usageMetadata worker, disimpan di `worker/data/gemini-usage.json` dan `worker/data/gemini-meta.json` (gitignored, tahan restart). Endpoint baca `GET /api/gemini/usage` tidak membocorkan kunci.
- Ubah status hanya dari localhost lewat ConfirmModal. Tanpa itu worker menjawab 403. Status tidak ditebak dari respons generate.
- Commit `7094a13` dan `3fde56e`, deploy `dpl_GkiTiJWwCdi4ZZYJtwc9VwXAn3W8`. Worker 3894 health 200. Playwright 360/390/1280 lulus, status tetap gratis.
- Keterbatasan: browser Chrome meminta izin akses jaringan lokal sebelum halaman production boleh membaca worker di komputer ini. Chatbot Builder dan teks yang hanya menyebut Gemini tidak menampilkan strip. Balasan otomatis WA belum memanggil Gemini.

## [28 Des 2026 21:50 WIB] AC-181 Urus Chat live 100% data real + worker VPS 24 jam

- Semua data demo (Ayu Kartika, Dimas Setiawan, Clara Wijaya, Hendra Gunawan, Siti Nurhaliza, Reza Mahendra, Putri Wulandari, Fajar Nugroho, agen/channel/lead/kampanye contoh) dihapus dari app/src/lib/mock-data.ts, worker/store.mjs, dan worker/data/store.json. UI awal kini state bersih; saat belum ada chat tampil "Belum ada pesan masuk — hubungkan WhatsApp untuk mulai menerima pesan." Fixture demo lama hanya untuk unit test (app/src/lib/demo-fixture.ts, worker/test-fixture-store.json). ConfirmModal tetap dipakai untuk aksi hapus/simpan.
- Worker Urus Chat dipasang di VPS Biznet Gio /opt/urus-chat-worker, PM2 urus-chat-worker port 3894, pm2 save. Perbaikan: server.mjs kini ikut listen saat dijalankan PM2 (pm_id). gemini.env disimpan di /opt/urus-chat-worker/secrets (chmod 600), /opt/secrets -> symlink.
- Caddy :80 menambah handle_path /uc-worker/* -> 127.0.0.1:3894 (backup Caddyfile.bak-ac181-*). HTTPS publik lewat proxy same-origin Vercel https://uruschat.online/uc-worker/* -> http://103.103.20.184/uc-worker/*. Health 200, CORS OK.
- Produksi memakai https://uruschat.online/uc-worker (worker loopback tersimpan diabaikan di host produksi). Polling sesi WA 2,5 detik; modal WhatsApp otomatis memulai sesi sehingga QR live muncul.
- Commit eecb456 dan 11e4ca4, push Alfikri27/urus-chat main. Deploy produksi Vercel sidiq-grup dpl_G6AeRXDJ7NeXMsoupMWwwA2SfcbN alias https://uruschat.online.
- Uji: tsc 0 error, worker 19/19, app 19/19, build lulus. Playwright live 360/390/1280: 0 data demo, overflow 0, 0 page error, strip Gemini terbaca (Token terpakai, API Gemini: gratis), QR WhatsApp live (data:image/png) muncul setelah Hubungkan Sekarang -> WhatsApp.
