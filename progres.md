# Progres Pembangunan — Urus Chat (v2 Paritas 100% SocialChat)

Tanggal: 25 Desember 2026 (13:35 WIB)
Lokasi Proyek: `C:\kerja\urus-chat\`

## Ringkasan Pencapaian v2

| Tahap | Komponen | Status | Hasil |
| --- | --- | --- | --- |
| 1 | Inspeksi SocialChat Asli | Selesai | 9 menu utama `app.socialchat.id` diinspeksi read-only, 11 screenshot referensi disimpan di `referensi-socialchat/` (gitignored). |
| 2 | Fondasi UI & Tema (Bagian 1) | Selesai | Slim white left icon rail 9 menu, topbar + banner peringatan WA, palet hijau emerald-putih bersih khas SocialChat, branding **Urus Chat** / **Urus AI**, PWA lengkap, formatter WIB deterministik (0 hydration error #418). |
| 3 | 8 Modul Paritas Penuh (Bagian 2) | Selesai | `SettingsModule.tsx` (12 submenu), `PipelineModule.tsx`, `AutomationsModule.tsx` (Chatbot AI + Builder), `ContactsModule.tsx` (13 kolom + CSV), `CampaignsModule.tsx` (Broadcast/Otomatis/Interaktif), `TemplatesModule.tsx` (WA API 4 tab + Quick Reply), `ReportsModule.tsx` (10 submenu + 7 KPI + grafik), `ChannelsModule.tsx` (8 channel + QR WA). |
| 4 | Backend Worker (`worker/`, port `3894`) | Aktif | Multi-WA Baileys + QR, Gemini `gemini-3.5-flash-lite` via header `x-goog-api-key`, masking secret kredensial saluran, 11/11 unit test lulus. |
| 5 | Verifikasi Akhir | Lulus 0 Error | Worker test 11/11, `tsc --noEmit` 0 error, Frontend test 9/9, `next build` 0 error, Playwright live 360/390/1280px 0 error & 0 overflow. |

## [28 Des 2026 14:46 WIB] Token, biaya Rp0, dan API Gemini gratis — LIVE

- Permintaan bro 12.05–13.26 WIB: setiap panel yang memakai API Gemini menampilkan token terpakai, biaya, status gratis/berbayar, dan info detail yang terus diperbarui.
- Commit fitur `7094a13` dan commit header loopback `3fde56e`, push ke Alfikri27/urus-chat main. Deploy production Vercel tim sidiq-grup `dpl_GkiTiJWwCdi4ZZYJtwc9VwXAn3W8`, alias https://urus-chat.vercel.app dan https://uruschat.online.
- Worker mencatat usageMetadata asli per fitur (Saran AI Gemini, Chatbot AI, Preview) ke `worker/data/` yang gitignored. Token lama tidak dikarang. Pencatatan mulai 28 Des 2026 14:43 WIB.
- Tampilan di atas Inbox, Chatbot AI, Pengaturan API Key, dan Agent MCP: token terpakai, biaya sebenarnya Rp0 selama gratis, perkiraan setara tarif berbayar berlabel hanya perkiraan, dan API Gemini: gratis. Info detail memuat model, input/output, per fitur, hari ini/total, tarif, waktu WIB, dan verifikasi 28 Des 2026 Google AI Studio Free tier akun sabaksentrals.
- Tarif disegarkan dari markdown resmi https://ai.google.dev/gemini-api/docs/pricing.md.txt. Jika gagal atau ragu, harga valid terakhir dipertahankan. Perubahan tarif dicatat.
- Pemilik di localhost dapat mengubah Gratis, Berbayar, atau Belum diverifikasi lewat ConfirmModal. Publik ditolak. Status produksi tetap gratis. Uji tidak mengubah status.
- Worker 3894 di-restart saat sesi WA terputus, health 200. Header loopback ditambah agar halaman production boleh membaca worker setelah izin jaringan lokal browser.
- Tes worker 19/19, app 19/19, typecheck, dan build lulus. Playwright production 360/390/1280: label terlihat, overflow 0, refresh tetap menampilkan angka. Contoh 14:46 WIB: 169 token, biaya Rp0, perkiraan Rp3,31.
- Layar yang hanya menyebut Gemini tanpa memanggil API: deskripsi meta layout, label aksi mock otomasi, dan Chatbot Builder. Balasan otomatis WhatsApp belum memanggil Gemini dan tidak diubah.

## [28 Des 2026 21:50 WIB] AC-181 Urus Chat live 100% data real + worker VPS 24 jam

- Semua data demo (Ayu Kartika, Dimas Setiawan, Clara Wijaya, Hendra Gunawan, Siti Nurhaliza, Reza Mahendra, Putri Wulandari, Fajar Nugroho, agen/channel/lead/kampanye contoh) dihapus dari app/src/lib/mock-data.ts, worker/store.mjs, dan worker/data/store.json. UI awal kini state bersih; saat belum ada chat tampil "Belum ada pesan masuk — hubungkan WhatsApp untuk mulai menerima pesan." Fixture demo lama hanya untuk unit test (app/src/lib/demo-fixture.ts, worker/test-fixture-store.json). ConfirmModal tetap dipakai untuk aksi hapus/simpan.
- Worker Urus Chat dipasang di VPS Biznet Gio /opt/urus-chat-worker, PM2 urus-chat-worker port 3894, pm2 save. Perbaikan: server.mjs kini ikut listen saat dijalankan PM2 (pm_id). gemini.env disimpan di /opt/urus-chat-worker/secrets (chmod 600), /opt/secrets -> symlink.
- Caddy :80 menambah handle_path /uc-worker/* -> 127.0.0.1:3894 (backup Caddyfile.bak-ac181-*). HTTPS publik lewat proxy same-origin Vercel https://uruschat.online/uc-worker/* -> http://103.103.20.184/uc-worker/*. Health 200, CORS OK.
- Produksi memakai https://uruschat.online/uc-worker (worker loopback tersimpan diabaikan di host produksi). Polling sesi WA 2,5 detik; modal WhatsApp otomatis memulai sesi sehingga QR live muncul.
- Commit eecb456 dan 11e4ca4, push Alfikri27/urus-chat main. Deploy produksi Vercel sidiq-grup dpl_G6AeRXDJ7NeXMsoupMWwwA2SfcbN alias https://uruschat.online.
- Uji: tsc 0 error, worker 19/19, app 19/19, build lulus. Playwright live 360/390/1280: 0 data demo, overflow 0, 0 page error, strip Gemini terbaca (Token terpakai, API Gemini: gratis), QR WhatsApp live (data:image/png) muncul setelah Hubungkan Sekarang -> WhatsApp.
