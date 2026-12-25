import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STORE_PATH = path.join(__dirname, 'data', 'store.json');

export function makeId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isoHoursAgo(hoursAgo) {
  return new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
}

function defaultWeekSchedule(start = '08:00', end = '17:00', weekendEnabled = false) {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    enabled: day === 0 ? false : day === 6 ? weekendEnabled : true,
    start,
    end,
  }));
}

export function createSeedData() {
  return {
    agents: [
      { id: 'agent-1', name: 'Sidiq Rahman', role: 'Admin & Supervisor', email: 'sidiq@uruschat.id', avatar: 'SR', online: true },
      { id: 'agent-2', name: 'Nadia Putri', role: 'CS Senior', email: 'nadia@uruschat.id', avatar: 'NP', online: true },
      { id: 'agent-3', name: 'Bima Pratama', role: 'Sales Executive', email: 'bima@uruschat.id', avatar: 'BP', online: true },
      { id: 'agent-4', name: 'Raka Wijaya', role: 'CS Support', email: 'raka@uruschat.id', avatar: 'RW', online: false },
    ],
    labels: [
      { id: 'lbl-vip', name: 'VIP', color: '#A66E43' },
      { id: 'lbl-reseller', name: 'Reseller', color: '#6D4C41' },
      { id: 'lbl-payment', name: 'Menunggu Bayar', color: '#D97706' },
      { id: 'lbl-complaint', name: 'Komplain', color: '#B91C1C' },
      { id: 'lbl-promo', name: 'Promo Hampers', color: '#047857' },
      { id: 'lbl-followup', name: 'Follow Up', color: '#1D4ED8' },
    ],
    channels: [
      { id: 'ch-wa-1', type: 'whatsapp', name: 'WhatsApp Utama (CS)', identifier: '+62 812-8800-1122', status: 'connected' },
      { id: 'ch-wa-api', type: 'whatsapp_api', name: 'WhatsApp Cloud API', identifier: '+62 811-9000-3344', status: 'connected' },
      { id: 'ch-ig', type: 'instagram', name: 'Instagram DM', identifier: '@sidiqroastery.id', status: 'connected' },
      { id: 'ch-fb', type: 'facebook', name: 'Facebook Messenger', identifier: 'Sidiq Roastery Official', status: 'connected' },
      { id: 'ch-web', type: 'webchat', name: 'Webchat Website', identifier: 'uruschat.id', status: 'connected' },
    ],
    waSessions: [
      { id: 'wa-cs-utama', name: 'WA CS Utama', phone: '+62 812-8800-1122', status: 'disconnected', updatedAt: isoHoursAgo(1) },
      { id: 'wa-sales-b2b', name: 'WA Sales B2B', phone: '+62 813-7700-4455', status: 'disconnected', updatedAt: isoHoursAgo(4) },
    ],
    contacts: [
      {
        id: 'cnt-1',
        name: 'Ayu Kartika',
        phone: '+62 812-3456-7890',
        email: 'ayu.kartika@kafeindah.co.id',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        labelIds: ['lbl-vip', 'lbl-reseller'],
        notes: 'Owner Kafe Indah Bandung, rutin pesan biji kopi Arabika Gayo 25kg/bulan.',
        alamat: 'Jl. Dago No. 42, Bandung',
        tanggalLahir: '1992-05-14',
        perusahaan: 'Kafe Indah Bandung',
        jabatan: 'Founder & Owner',
        lastActiveAt: isoHoursAgo(0.2),
        createdAt: isoHoursAgo(120),
      },
      {
        id: 'cnt-2',
        name: 'Dimas Setiawan',
        phone: '+62 857-9012-3344',
        email: 'dimas.setiawan@gmail.com',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        labelIds: ['lbl-payment'],
        notes: 'Order 15 box Hampers Kopi Sidiq Signature untuk klien kantor.',
        alamat: 'Mega Kuningan, Jakarta Selatan',
        tanggalLahir: '1990-08-22',
        perusahaan: 'PT Karya Mandiri Digital',
        jabatan: 'Operations Manager',
        lastActiveAt: isoHoursAgo(0.5),
        createdAt: isoHoursAgo(96),
      },
      {
        id: 'cnt-3',
        name: 'Clara Wijaya',
        phone: '+62 818-2211-9988',
        email: 'clara@studioarca.id',
        channelId: 'ch-ig',
        channelType: 'instagram',
        labelIds: ['lbl-promo', 'lbl-followup'],
        notes: 'Tertarik paket custom sleeve hampers untuk event akhir tahun.',
        alamat: 'Kemang Timur No. 18, Jakarta',
        tanggalLahir: '1995-11-03',
        perusahaan: 'Studio Arca Creative',
        jabatan: 'Brand Director',
        lastActiveAt: isoHoursAgo(1.1),
        createdAt: isoHoursAgo(72),
      },
      {
        id: 'cnt-4',
        name: 'Hendra Gunawan',
        phone: '+62 811-4455-6677',
        email: 'hendra@mitrahotel.id',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        labelIds: ['lbl-reseller', 'lbl-vip'],
        notes: 'Procurement Hotel Nusantara Jakarta, negosiasi kontrak supply 6 bulan.',
        alamat: 'Jl. Sudirman Kav. 52, Jakarta',
        tanggalLahir: '1986-02-19',
        perusahaan: 'Hotel Nusantara Group',
        jabatan: 'Head of Procurement',
        lastActiveAt: isoHoursAgo(2.3),
        createdAt: isoHoursAgo(150),
      },
      {
        id: 'cnt-5',
        name: 'Siti Nurhaliza',
        phone: '+62 821-6677-8899',
        email: 'siti.nur@tokokue.id',
        channelId: 'ch-fb',
        channelType: 'facebook',
        labelIds: ['lbl-complaint'],
        notes: 'Paket datang dengan 1 kaleng penyok, butuh penggantian cepat.',
        alamat: 'Jl. Margonda Raya No. 88, Depok',
        tanggalLahir: '1994-07-09',
        perusahaan: 'Toko Kue Manis',
        jabatan: 'Pemilik Usaha',
        lastActiveAt: isoHoursAgo(3.2),
        createdAt: isoHoursAgo(60),
      },
      {
        id: 'cnt-6',
        name: 'Reza Mahendra',
        phone: '+62 878-1122-3344',
        email: 'reza.mahendra@startupku.id',
        channelId: 'ch-web',
        channelType: 'webchat',
        labelIds: ['lbl-followup'],
        notes: 'Tanya paket langganan kopi pantry kantor 40 karyawan.',
        alamat: 'BSD Green Office Park, Tangerang',
        tanggalLahir: '1993-03-27',
        perusahaan: 'Startupku Teknologi',
        jabatan: 'People & Workplace Lead',
        lastActiveAt: isoHoursAgo(4.5),
        createdAt: isoHoursAgo(40),
      },
      {
        id: 'cnt-7',
        name: 'Putri Wulandari',
        phone: '+62 813-5566-7788',
        email: 'putri.wulandari@gmail.com',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        labelIds: ['lbl-promo'],
        notes: 'Repeat buyer retail 3x, suka varian Toraja & House Blend.',
        alamat: 'Bintaro Sektor 9, Tangerang Selatan',
        tanggalLahir: '1997-12-01',
        perusahaan: 'Freelance Designer',
        jabatan: 'UI/UX Designer',
        lastActiveAt: isoHoursAgo(8),
        createdAt: isoHoursAgo(200),
      },
      {
        id: 'cnt-8',
        name: 'Fajar Nugroho',
        phone: '+62 819-3344-5566',
        email: 'fajar@kedainugroho.com',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        labelIds: ['lbl-reseller'],
        notes: 'Calon reseller area Surabaya Timur, minta katalog & sampel.',
        alamat: 'Jl. Dharmahusada No. 110, Surabaya',
        tanggalLahir: '1991-09-15',
        perusahaan: 'Kedai Nugroho',
        jabatan: 'Owner & Roaster',
        lastActiveAt: isoHoursAgo(14),
        createdAt: isoHoursAgo(180),
      },
    ],
    conversations: [
      {
        id: 'conv-1',
        contactId: 'cnt-1',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        status: 'open',
        assignedAgentId: 'agent-2',
        waitingRoom: false,
        unreadCount: 2,
        labelIds: ['lbl-vip', 'lbl-reseller'],
        lastMessageAt: isoHoursAgo(0.2),
        firstResponseSeconds: 45,
        messages: [
          {
            id: 'msg-101',
            senderType: 'customer',
            senderName: 'Ayu Kartika',
            type: 'text',
            text: 'Halo Kak Nadia, stok Arabika Gayo Wash 25kg untuk pengiriman Jumat ready ya?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.8),
          },
          {
            id: 'msg-102',
            senderType: 'agent',
            senderName: 'Nadia Putri',
            type: 'text',
            text: 'Halo Kak Ayu! Ready kak, fresh roast hari Rabu besok. Mau sekalian tambah House Blend Sidiq 5kg seperti bulan lalu?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.6),
          },
          {
            id: 'msg-103',
            senderType: 'agent',
            senderName: 'Nadia Putri',
            type: 'text',
            text: 'Catatan tim gudang: Kak Ayu klien VIP, pastikan batch roasting medium-light dan sertakan invoice cetak.',
            status: 'sent',
            isInternal: true,
            createdAt: isoHoursAgo(0.5),
          },
          {
            id: 'msg-104',
            senderType: 'customer',
            senderName: 'Ayu Kartika',
            type: 'media',
            text: 'Ini PO resmi dari Kafe Indah ya kak, tolong dicek dulu totalnya.',
            media: {
              kind: 'document',
              filename: 'PO-KafeIndah-Desember.pdf',
              sizeLabel: '420 KB',
              url: '#doc-po-kafeindah',
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.25),
          },
          {
            id: 'msg-105',
            senderType: 'customer',
            senderName: 'Ayu Kartika',
            type: 'text',
            text: 'Kalau bisa kirim invoice QRIS/BCA hari ini biar langsung kami transfer ya.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.2),
          },
        ],
      },
      {
        id: 'conv-2',
        contactId: 'cnt-2',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        status: 'open',
        assignedAgentId: null,
        waitingRoom: true,
        unreadCount: 1,
        labelIds: ['lbl-payment'],
        lastMessageAt: isoHoursAgo(0.5),
        firstResponseSeconds: 90,
        messages: [
          {
            id: 'msg-201',
            senderType: 'customer',
            senderName: 'Dimas Setiawan',
            type: 'text',
            text: 'Selamat siang, untuk 15 box Hampers Kopi Sidiq Signature apakah masih bisa kirim besok ke Kuningan Jakarta?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.9),
          },
          {
            id: 'msg-202',
            senderType: 'agent',
            senderName: 'Bot Urus Chat',
            type: 'interactive',
            text: 'Terima kasih sudah menghubungi Sidiq Roastery! Silakan pilih layanan cepat di bawah ini:',
            interactive: {
              kind: 'button',
              title: 'Layanan Cepat Hampers',
              body: 'Pilih opsi agar tim kami langsung memproses pesanan Anda:',
              footer: 'Sidiq Roastery Official',
              buttons: [
                { id: 'btn-1', label: 'Cek Stok Hampers' },
                { id: 'btn-2', label: 'Minta Invoice' },
                { id: 'btn-3', label: 'Hubungi Sales' },
              ],
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(0.85),
          },
          {
            id: 'msg-203',
            senderType: 'customer',
            senderName: 'Dimas Setiawan',
            type: 'text',
            text: 'Minta Invoice ya, nanti pakai kurir instant mobil.',
            status: 'delivered',
            isInternal: false,
            createdAt: isoHoursAgo(0.5),
          },
        ],
      },
      {
        id: 'conv-3',
        contactId: 'cnt-3',
        channelId: 'ch-ig',
        channelType: 'instagram',
        status: 'open',
        assignedAgentId: 'agent-3',
        waitingRoom: false,
        unreadCount: 1,
        labelIds: ['lbl-promo', 'lbl-followup'],
        lastMessageAt: isoHoursAgo(1.1),
        firstResponseSeconds: 120,
        messages: [
          {
            id: 'msg-301',
            senderType: 'customer',
            senderName: 'Clara Wijaya',
            type: 'media',
            text: 'Kak, mau tanya paket hampers custom logo seperti postingan ini untuk 50 box kena berapa ya?',
            media: {
              kind: 'image',
              filename: 'referensi-hampers-sidiq.jpg',
              sizeLabel: '1.1 MB',
              url: '/logo-urus-chat.svg',
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(1.4),
          },
          {
            id: 'msg-302',
            senderType: 'agent',
            senderName: 'Bima Pratama',
            type: 'text',
            text: 'Halo Kak Clara! Untuk 50 box custom sleeve & kartu ucapan harga spesial Rp165.000/box sudah termasuk desain free revisi 2x.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(1.2),
          },
          {
            id: 'msg-303',
            senderType: 'customer',
            senderName: 'Clara Wijaya',
            type: 'text',
            text: 'Menarik banget kak! Boleh kirim pilihan isi varian kopinya?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(1.1),
          },
        ],
      },
      {
        id: 'conv-4',
        contactId: 'cnt-4',
        channelId: 'ch-wa-1',
        channelType: 'whatsapp',
        status: 'pending',
        assignedAgentId: 'agent-3',
        waitingRoom: false,
        unreadCount: 0,
        labelIds: ['lbl-reseller', 'lbl-vip'],
        lastMessageAt: isoHoursAgo(2.3),
        firstResponseSeconds: 60,
        messages: [
          {
            id: 'msg-401',
            senderType: 'customer',
            senderName: 'Hendra Gunawan',
            type: 'text',
            text: 'Pak Bima, draft kontrak supply kopi untuk 3 cabang Hotel Nusantara sudah kami teruskan ke finance.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(2.6),
          },
          {
            id: 'msg-402',
            senderType: 'agent',
            senderName: 'Bima Pratama',
            type: 'text',
            text: 'Siap Pak Hendra, terima kasih banyak. Jika tim finance butuh NPWP atau katalog tambahan silakan kabari ya Pak.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(2.3),
          },
        ],
      },
      {
        id: 'conv-5',
        contactId: 'cnt-5',
        channelId: 'ch-fb',
        channelType: 'facebook',
        status: 'open',
        assignedAgentId: null,
        waitingRoom: true,
        unreadCount: 2,
        labelIds: ['lbl-complaint'],
        lastMessageAt: isoHoursAgo(3.2),
        firstResponseSeconds: 180,
        messages: [
          {
            id: 'msg-501',
            senderType: 'customer',
            senderName: 'Siti Nurhaliza',
            type: 'text',
            text: 'Halo admin, pesanan #UC-8841 baru saja sampai tapi 1 kaleng kopi penyok di bagian tutupnya.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(3.3),
          },
          {
            id: 'msg-502',
            senderType: 'customer',
            senderName: 'Siti Nurhaliza',
            type: 'media',
            text: 'Saya lampirkan rekaman suara kronologi penerimaan paketnya ya.',
            media: {
              kind: 'audio',
              filename: 'voice-note-siti.ogg',
              sizeLabel: '0:28',
              url: '#audio-note',
            },
            status: 'delivered',
            isInternal: false,
            createdAt: isoHoursAgo(3.2),
          },
        ],
      },
      {
        id: 'conv-6',
        contactId: 'cnt-6',
        channelId: 'ch-web',
        channelType: 'webchat',
        status: 'open',
        assignedAgentId: 'agent-1',
        waitingRoom: false,
        unreadCount: 0,
        labelIds: ['lbl-followup'],
        lastMessageAt: isoHoursAgo(4.5),
        firstResponseSeconds: 55,
        messages: [
          {
            id: 'msg-601',
            senderType: 'customer',
            senderName: 'Reza Mahendra',
            type: 'text',
            text: 'Halo, apakah ada paket berlangganan biji kopi bulanan + pinjam mesin espresso untuk kantor 40 orang?',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(4.8),
          },
          {
            id: 'msg-602',
            senderType: 'agent',
            senderName: 'Sidiq Rahman',
            type: 'interactive',
            text: 'Halo Kak Reza! Ada paket Office Coffee Subscription kami. Silakan lihat daftar paketnya:',
            interactive: {
              kind: 'list',
              title: 'Paket Office Coffee Sidiq',
              body: 'Termasuk maintenance rutin & pengiriman fresh roast setiap 2 minggu.',
              footer: 'Pilih paket untuk detail penawaran',
              buttonText: 'Lihat Paket',
              sections: [
                {
                  title: 'Paket Kantor',
                  rows: [
                    { id: 'pkg-s', title: 'Starter Office (20-40 org)', description: 'Rp2.450.000/bulan - 6kg biji kopi + mesin otomatis' },
                    { id: 'pkg-m', title: 'Growth Office (40-80 org)', description: 'Rp4.200.000/bulan - 12kg biji kopi + maintenance' },
                  ],
                },
              ],
            },
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(4.5),
          },
        ],
      },
      {
        id: 'conv-7',
        contactId: 'cnt-7',
        channelId: 'ch-wa-api',
        channelType: 'whatsapp_api',
        status: 'resolved',
        assignedAgentId: 'agent-2',
        waitingRoom: false,
        unreadCount: 0,
        labelIds: ['lbl-promo'],
        lastMessageAt: isoHoursAgo(8),
        firstResponseSeconds: 40,
        messages: [
          {
            id: 'msg-701',
            senderType: 'customer',
            senderName: 'Putri Wulandari',
            type: 'text',
            text: 'Paket Toraja & House Blend sudah sampai dengan aman dan wangi banget! Makasih kak.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(8.2),
          },
          {
            id: 'msg-702',
            senderType: 'agent',
            senderName: 'Nadia Putri',
            type: 'text',
            text: 'Terima kasih banyak Kak Putri! Selamat menikmati kopinya, ditunggu pesanan berikutnya ya.',
            status: 'read',
            isInternal: false,
            createdAt: isoHoursAgo(8),
          },
        ],
      },
    ],
    pipelines: [
      {
        id: 'pipe-sales',
        name: 'Pipeline Penjualan B2B & Hampers',
        description: 'Pelacakan prospek korporat, kafe, dan pesanan hampers jumlah besar.',
        stages: [
          { id: 'stg-1', name: 'Prospek Baru', color: '#8D5A34' },
          { id: 'stg-2', name: 'Kualifikasi', color: '#A66E43' },
          { id: 'stg-3', name: 'Penawaran Dikirim', color: '#C69763' },
          { id: 'stg-4', name: 'Negosiasi', color: '#6D4C41' },
          { id: 'stg-5', name: 'Closing', color: '#3E2723' },
        ],
      },
      {
        id: 'pipe-reseller',
        name: 'Onboarding Reseller & Kemitraan',
        description: 'Alur aktivasi mitra reseller baru di seluruh Indonesia.',
        stages: [
          { id: 'rstg-1', name: 'Pendaftaran', color: '#8D5A34' },
          { id: 'rstg-2', name: 'Review & Sampel', color: '#C69763' },
          { id: 'rstg-3', name: 'Order Perdana', color: '#6D4C41' },
          { id: 'rstg-4', name: 'Mitra Aktif', color: '#3E2723' },
        ],
      },
    ],
    leads: [
      {
        id: 'lead-1',
        pipelineId: 'pipe-sales',
        stageId: 'stg-5',
        contactId: 'cnt-1',
        conversationId: 'conv-1',
        title: 'Repeat PO Arabika Gayo 25kg - Kafe Indah',
        value: 6750000,
        status: 'won',
        assignedAgentId: 'agent-2',
        notes: 'PO diterima, jadwal kirim Jumat.',
        createdAt: isoHoursAgo(48),
        updatedAt: isoHoursAgo(0.2),
      },
      {
        id: 'lead-2',
        pipelineId: 'pipe-sales',
        stageId: 'stg-3',
        contactId: 'cnt-2',
        conversationId: 'conv-2',
        title: '15 Box Hampers Signature - Dimas',
        value: 2850000,
        status: 'open',
        assignedAgentId: 'agent-2',
        notes: 'Menunggu kirim invoice dan transfer.',
        createdAt: isoHoursAgo(18),
        updatedAt: isoHoursAgo(0.5),
      },
      {
        id: 'lead-3',
        pipelineId: 'pipe-sales',
        stageId: 'stg-2',
        contactId: 'cnt-3',
        conversationId: 'conv-3',
        title: '50 Box Custom Hampers Studio Arca',
        value: 8250000,
        status: 'open',
        assignedAgentId: 'agent-3',
        notes: 'Butuh kirim daftar pilihan varian kopi.',
        createdAt: isoHoursAgo(24),
        updatedAt: isoHoursAgo(1.1),
      },
      {
        id: 'lead-4',
        pipelineId: 'pipe-sales',
        stageId: 'stg-4',
        contactId: 'cnt-4',
        conversationId: 'conv-4',
        title: 'Kontrak Supply 6 Bulan Hotel Nusantara',
        value: 36000000,
        status: 'open',
        assignedAgentId: 'agent-3',
        notes: 'Review final di divisi finance hotel.',
        createdAt: isoHoursAgo(96),
        updatedAt: isoHoursAgo(2.3),
      },
      {
        id: 'lead-5',
        pipelineId: 'pipe-sales',
        stageId: 'stg-1',
        contactId: 'cnt-6',
        conversationId: 'conv-6',
        title: 'Office Subscription Startupku (40 org)',
        value: 2450000,
        status: 'open',
        assignedAgentId: 'agent-1',
        notes: 'Sudah dikirim daftar paket via Webchat.',
        createdAt: isoHoursAgo(6),
        updatedAt: isoHoursAgo(4.5),
      },
      {
        id: 'lead-6',
        pipelineId: 'pipe-reseller',
        stageId: 'rstg-2',
        contactId: 'cnt-8',
        conversationId: null,
        title: 'Reseller Surabaya Timur - Kedai Nugroho',
        value: 4500000,
        status: 'open',
        assignedAgentId: 'agent-3',
        notes: 'Paket sampel 3 varian sudah dikirim via JNE.',
        createdAt: isoHoursAgo(72),
        updatedAt: isoHoursAgo(14),
      },
      {
        id: 'lead-7',
        pipelineId: 'pipe-reseller',
        stageId: 'rstg-4',
        contactId: 'cnt-1',
        conversationId: 'conv-1',
        title: 'Kemitraan Roastery Bandung',
        value: 15000000,
        status: 'won',
        assignedAgentId: 'agent-1',
        notes: 'Aktif berlangganan bulanan.',
        createdAt: isoHoursAgo(240),
        updatedAt: isoHoursAgo(20),
      },
    ],
    campaigns: [
      {
        id: 'cmp-1',
        title: 'Promo Early Bird Hampers Akhir Tahun',
        channelId: 'ch-wa-api',
        templateId: 'watpl-1',
        message: 'Halo {{nama}}, nikmati diskon 15% untuk pemesanan Hampers Kopi Sidiq Signature sebelum tanggal 28!',
        labelIds: ['lbl-vip', 'lbl-promo'],
        excludeLabelIds: ['lbl-complaint'],
        broadcastTime: '2026-12-26 09:00 WIB',
        delaySeconds: 8,
        dryRun: true,
        status: 'sent',
        stats: { totalTarget: 42, sentCount: 42, deliveredCount: 40, readCount: 34 },
        createdAt: isoHoursAgo(48),
      },
      {
        id: 'cmp-2',
        title: 'Update Stok Fresh Roast Gayo & Toraja',
        channelId: 'ch-wa-1',
        templateId: '',
        message: 'Fresh roast minggu ini sudah turun! Arabika Gayo, Toraja Sapan, dan House Blend siap kirim untuk mitra reseller.',
        labelIds: ['lbl-reseller'],
        excludeLabelIds: [],
        broadcastTime: '2026-12-27 10:30 WIB',
        delaySeconds: 12,
        dryRun: true,
        status: 'pending',
        stats: { totalTarget: 18, sentCount: 0, deliveredCount: 0, readCount: 0 },
        createdAt: isoHoursAgo(12),
      },
      {
        id: 'cmp-3',
        title: 'Simulasi Follow-up Keranjang & Invoice',
        channelId: 'ch-wa-api',
        templateId: 'watpl-2',
        message: 'Halo {{nama}}, pesanan Anda masih tersimpan. Selesaikan pembayaran hari ini agar langsung masuk antrean kirim.',
        labelIds: ['lbl-payment'],
        excludeLabelIds: ['lbl-complaint'],
        broadcastTime: '2026-12-25 14:00 WIB',
        delaySeconds: 10,
        dryRun: true,
        status: 'simulated',
        stats: { totalTarget: 5, sentCount: 5, deliveredCount: 5, readCount: 0 },
        createdAt: isoHoursAgo(3),
      },
    ],
    autoResponse: {
      timezone: 'Asia/Jakarta',
      online: {
        enabled: true,
        message: 'Halo! Terima kasih telah menghubungi Sidiq Roastery melalui Urus Chat. Tim CS kami sedang online dan segera membalas pesan Anda dalam 1-3 menit.',
        schedule: defaultWeekSchedule('08:00', '17:00', true),
      },
      offline: {
        enabled: true,
        message: 'Halo! Saat ini tim kami berada di luar jam operasional (Senin-Sabtu 08:00-17:00 WIB). Silakan tinggalkan pesan Anda, kami akan balas paling awal besok pagi.',
        schedule: defaultWeekSchedule('17:01', '07:59', true),
      },
    },
    chatAutomations: [
      {
        id: 'auto-1',
        name: 'Sambutan Prospek Reseller Baru',
        channelIds: ['ch-wa-1', 'ch-wa-api'],
        triggerType: 'keyword',
        keywords: ['reseller', 'agen', 'grosir'],
        isActive: true,
        messages: [
          { id: 'am-1', delaySeconds: 2, text: 'Halo! Terima kasih tertarik menjadi Mitra Reseller Sidiq Roastery.' },
          { id: 'am-2', delaySeconds: 10, text: 'Berikut syarat ringkas: minimal order perdana 20 pcs dengan margin hingga 30%. Boleh info kota domisili Anda?' },
        ],
      },
      {
        id: 'auto-2',
        name: 'Follow-up Pengiriman & Resi',
        channelIds: ['ch-wa-api', 'ch-ig'],
        triggerType: 'keyword',
        keywords: ['resi', 'paket', 'ongkir'],
        isActive: true,
        messages: [
          { id: 'am-3', delaySeconds: 3, text: 'Untuk pengecekan ongkir atau nomor resi, silakan kirimkan nomor pesanan (#UC-xxxx) atau kecamatan tujuan Anda ya.' },
        ],
      },
      {
        id: 'auto-3',
        name: 'Survei Kepuasan Setelah Selesai',
        channelIds: ['ch-wa-1', 'ch-web'],
        triggerType: 'resolved',
        keywords: [],
        isActive: false,
        messages: [
          { id: 'am-4', delaySeconds: 30, text: 'Terima kasih sudah berbelanja di Sidiq Roastery! Beri nilai 1-5 untuk pelayanan kami hari ini ya.' },
        ],
      },
    ],
    chatbots: [
      {
        id: 'bot-1',
        name: 'Asisten Katalog & Harga Otomatis',
        channelIds: ['ch-wa-1', 'ch-wa-api', 'ch-ig'],
        isActive: true,
        triggers: [
          {
            id: 'trg-1',
            type: 'chat-in',
            matchMode: 'contains',
            keywords: ['katalog', 'harga', 'pricelist', 'hampers'],
            labelIds: [],
          },
          {
            id: 'trg-2',
            type: 'interactive-message',
            matchMode: 'exact',
            keywords: ['Cek Stok Hampers'],
            labelIds: [],
          },
        ],
        actions: [
          { id: 'act-1', type: 'send-interactive', value: 'int-1', label: 'Kirim Menu Layanan Cepat Hampers' },
          { id: 'act-2', type: 'add-label', value: 'lbl-promo', label: 'Tambahkan label Promo Hampers' },
        ],
      },
      {
        id: 'bot-2',
        name: 'Eskalasi Komplain Prioritas',
        channelIds: ['ch-wa-1', 'ch-fb', 'ch-web'],
        isActive: true,
        triggers: [
          {
            id: 'trg-3',
            type: 'last-message-customer',
            matchMode: 'contains',
            keywords: ['rusak', 'penyok', 'komplain', 'salah kirim'],
            labelIds: [],
          },
        ],
        actions: [
          { id: 'act-3', type: 'add-label', value: 'lbl-complaint', label: 'Tandai Komplain' },
          { id: 'act-4', type: 'assign-agent', value: 'agent-1', label: 'Tugaskan ke Supervisor Sidiq' },
          { id: 'act-5', type: 'send-text', value: 'Mohon maaf atas kendalanya. Laporan Anda kami prioritaskan dan supervisor kami segera menghubungi Anda.', label: 'Kirim balasan empati' },
        ],
      },
      {
        id: 'bot-3',
        name: 'AI Copilot Sales B2B 24 Jam',
        channelIds: ['ch-web', 'ch-wa-api'],
        isActive: false,
        triggers: [
          {
            id: 'trg-4',
            type: 'pipelead',
            matchMode: 'contains',
            keywords: ['kontrak', 'kantor', 'subscription'],
            labelIds: ['lbl-reseller'],
          },
        ],
        actions: [
          { id: 'act-6', type: 'ai-copilot', value: 'gemini-3.5-flash-lite', label: 'Jawab cerdas dengan AI Gemini' },
          { id: 'act-7', type: 'move-pipeline', value: 'pipe-sales:stg-2', label: 'Pindahkan ke stage Kualifikasi' },
        ],
      },
    ],
    quickReplies: [
      { id: 'qr-1', alias: '/salam', title: 'Sapaan Ramah', text: 'Halo Kak! Selamat datang di Sidiq Roastery. Ada varian kopi atau paket hampers yang sedang dicari hari ini?' },
      { id: 'qr-2', alias: '/katalog', title: 'Ringkasan Katalog', text: 'Berikut produk favorit kami: 1) Arabika Gayo 250g Rp95.000, 2) Toraja Sapan 250g Rp98.000, 3) Hampers Signature Box Rp185.000. Mau kami kirim foto detailnya?' },
      { id: 'qr-3', alias: '/ongkir', title: 'Info Pengiriman', text: 'Pengiriman dari Jakarta Selatan setiap Senin-Sabtu pukul 15.00 WIB via JNE, J&T, SiCepat, dan GoSend/GrabExpress Instant.' },
      { id: 'qr-4', alias: '/rekening', title: 'Rekening Resmi', text: 'Pembayaran resmi atas nama PT Sidiq Kopi Nusantara: BCA 8810-4455-22 atau QRIS resmi di link invoice. Mohon kirim bukti transfer setelah pembayaran ya Kak.' },
      { id: 'qr-5', alias: '/komplain', title: 'Penanganan Komplain', text: 'Mohon maaf atas ketidaknyamanannya Kak. Boleh kirimkan nomor pesanan serta foto/video unboxing agar tim kami segera kirim penggantian gratis?' },
      { id: 'qr-6', alias: '/closing', title: 'Penutup Hangat', text: 'Terima kasih banyak sudah mempercayakan kebutuhan kopi Anda kepada Sidiq Roastery. Jika ada kebutuhan lain, silakan hubungi kami kapan saja!' },
    ],
    waTemplates: [
      {
        id: 'watpl-1',
        name: 'promo_hampers_akhir_tahun',
        category: 'MARKETING',
        language: 'id',
        status: 'APPROVED',
        header: 'Promo Spesial Hampers Sidiq',
        body: 'Halo {{1}}, dapatkan potongan 15% untuk pemesanan Hampers Kopi Sidiq Signature khusus minggu ini. Gratis kartu ucapan custom perusahaan!',
        footer: 'Balas STOP untuk berhenti menerima promo',
        insights: { sent: 1240, delivered: 1198, read: 982, clicked: 314 },
        createdAt: isoHoursAgo(240),
      },
      {
        id: 'watpl-2',
        name: 'pengingat_pembayaran_invoice',
        category: 'UTILITY',
        language: 'id',
        status: 'APPROVED',
        header: 'Konfirmasi Pesanan #{{1}}',
        body: 'Halo {{2}}, pesanan Anda senilai Rp{{3}} menunggu pembayaran. Silakan selesaikan sebelum pukul 15.00 WIB agar dikirim hari ini.',
        footer: 'Sidiq Roastery Billing',
        insights: { sent: 485, delivered: 479, read: 441, clicked: 208 },
        createdAt: isoHoursAgo(180),
      },
      {
        id: 'watpl-3',
        name: 'katalog_reseller_q1',
        category: 'MARKETING',
        language: 'id',
        status: 'PENDING',
        header: 'Daftar Harga Reseller Terbaru',
        body: 'Halo Mitra {{1}}, daftar harga fresh roast kuartal terbaru sudah tersedia dengan margin khusus hingga 30%.',
        footer: 'Tim Kemitraan Sidiq',
        insights: { sent: 0, delivered: 0, read: 0, clicked: 0 },
        createdAt: isoHoursAgo(20),
      },
      {
        id: 'watpl-4',
        name: 'flash_sale_lama',
        category: 'MARKETING',
        language: 'id',
        status: 'REJECTED',
        header: 'DISKON BESAR!!!',
        body: 'Klik link ini sekarang juga sebelum kehabisan stok!',
        footer: 'Promo terbatas',
        insights: { sent: 0, delivered: 0, read: 0, clicked: 0 },
        createdAt: isoHoursAgo(360),
      },
    ],
    interactiveMessages: [
      {
        id: 'int-1',
        name: 'Menu Layanan Cepat Hampers',
        kind: 'button',
        title: 'Layanan Cepat Hampers',
        body: 'Halo! Pilih layanan yang Anda butuhkan agar tim Sidiq Roastery langsung membantu:',
        footer: 'Urus Chat · Sidiq Roastery',
        buttons: [
          { id: 'b1', label: 'Cek Stok Hampers' },
          { id: 'b2', label: 'Minta Invoice' },
          { id: 'b3', label: 'Hubungi Sales' },
        ],
      },
      {
        id: 'int-2',
        name: 'Konfirmasi Jadwal Kirim',
        kind: 'button',
        title: 'Pilih Pengiriman',
        body: 'Pesanan Anda sudah siap dikemas. Pilih metode pengiriman yang paling nyaman:',
        footer: 'Pengiriman dari Jakarta Selatan',
        buttons: [
          { id: 'b4', label: 'Instant Hari Ini' },
          { id: 'b5', label: 'Reguler JNE/SiCepat' },
        ],
      },
      {
        id: 'int-3',
        name: 'Daftar Paket Office Coffee',
        kind: 'list',
        title: 'Paket Office Coffee Sidiq',
        body: 'Solusi kopi fresh roast & mesin otomatis untuk kenyamanan tim kantor Anda.',
        footer: 'Bebas biaya instalasi area Jabodetabek',
        buttonText: 'Lihat Paket',
        sections: [
          {
            title: 'Langganan Bulanan',
            rows: [
              { id: 'r1', title: 'Starter Office (20-40 org)', description: 'Rp2.450.000/bln · 6kg biji kopi + mesin' },
              { id: 'r2', title: 'Growth Office (40-80 org)', description: 'Rp4.200.000/bln · 12kg biji kopi + maintenance' },
            ],
          },
          {
            title: 'Uji Coba',
            rows: [
              { id: 'r3', title: 'Free Tasting di Kantor', description: 'Jadwalkan barista kami demo langsung di kantor Anda' },
            ],
          },
        ],
      },
      {
        id: 'int-4',
        name: 'Katalog Varian Single Origin',
        kind: 'list',
        title: 'Single Origin Fresh Roast',
        body: 'Pilih varian kopi Nusantara favorit Anda (tersedia biji utuh atau giling):',
        footer: 'Roast date maksimal 3 hari sebelum kirim',
        buttonText: 'Pilih Varian',
        sections: [
          {
            title: 'Sumatera & Sulawesi',
            rows: [
              { id: 'r4', title: 'Arabika Gayo Wash 250g', description: 'Rp95.000 · Notes: Cokelat, Jeruk Manis' },
              { id: 'r5', title: 'Toraja Sapan 250g', description: 'Rp98.000 · Notes: Karamel, Rempah Lembut' },
            ],
          },
        ],
      },
    ],
    aiSettings: {
      enabled: true,
      primaryModel: 'gemini-3.5-flash-lite',
      fallbackModel: 'gemini-3.5-flash',
      businessName: 'Sidiq Roastery (Urus Chat)',
      persona: 'Asisten CS & Sales ramah berbahasa Indonesia yang sopan, cepat tanggap, memahami produk kopi Nusantara, hampers korporat, dan kemitraan reseller.',
      tone: 'ramah-profesional',
      autoSuggest: true,
    },
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const text = String(csvText || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export function createStore(options = {}) {
  const dataFile = options.dataFile || DEFAULT_STORE_PATH;
  let state;

  function load() {
    try {
      if (fs.existsSync(dataFile)) {
        const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.conversations)) {
          state = parsed;
          return state;
        }
      }
    } catch {
      // fallback to fresh seed
    }
    state = createSeedData();
    save();
    return state;
  }

  function save() {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(state, null, 2), 'utf8');
  }

  load();

  function getState() {
    return state;
  }

  function listConversations(filters = {}) {
    const q = String(filters.q || '').trim().toLowerCase();
    const tab = String(filters.tab || 'all');
    const channelId = String(filters.channelId || '');
    const labelId = String(filters.labelId || '');
    const agentId = String(filters.agentId || '');

    return state.conversations
      .filter((conv) => {
        const contact = state.contacts.find((c) => c.id === conv.contactId);
        if (tab === 'waiting' && !conv.waitingRoom) return false;
        if (tab === 'assigned' && !conv.assignedAgentId) return false;
        if (tab === 'unread' && !(conv.unreadCount > 0)) return false;
        if (tab === 'resolved' && conv.status !== 'resolved') return false;
        if (channelId && conv.channelId !== channelId && conv.channelType !== channelId) return false;
        if (labelId && !(conv.labelIds || []).includes(labelId)) return false;
        if (agentId && conv.assignedAgentId !== agentId) return false;
        if (q) {
          const hay = [
            contact?.name || '',
            contact?.phone || '',
            contact?.email || '',
            ...(conv.messages || []).map((m) => m.text || ''),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  }

  function updateConversation(id, patch = {}) {
    const conv = state.conversations.find((c) => c.id === id);
    if (!conv) return null;
    if (Object.prototype.hasOwnProperty.call(patch, 'assignedAgentId')) {
      conv.assignedAgentId = patch.assignedAgentId || null;
      conv.waitingRoom = !conv.assignedAgentId && conv.status !== 'resolved';
    }
    if (patch.status && ['open', 'pending', 'resolved'].includes(patch.status)) {
      conv.status = patch.status;
      if (conv.status === 'resolved') {
        conv.waitingRoom = false;
      }
    }
    if (Array.isArray(patch.labelIds)) {
      conv.labelIds = [...new Set(patch.labelIds)];
      const contact = state.contacts.find((c) => c.id === conv.contactId);
      if (contact) contact.labelIds = [...conv.labelIds];
    }
    if (patch.markRead) {
      conv.unreadCount = 0;
    }
    save();
    return conv;
  }

  function addMessage(conversationId, payload = {}) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return null;
    const isInternal = Boolean(payload.isInternal);
    const senderType = payload.senderType === 'customer' ? 'customer' : 'agent';
    const agent = state.agents.find((a) => a.id === payload.agentId) || state.agents[0];
    const contact = state.contacts.find((c) => c.id === conv.contactId);

    const msg = {
      id: makeId('msg'),
      senderType,
      senderName:
        payload.senderName ||
        (senderType === 'customer' ? contact?.name || 'Pelanggan' : agent?.name || 'Agen'),
      type: payload.type || (payload.interactive ? 'interactive' : payload.media ? 'media' : 'text'),
      text: String(payload.text || '').trim(),
      media: payload.media || undefined,
      interactive: payload.interactive || undefined,
      templateName: payload.templateName || undefined,
      status: senderType === 'customer' ? 'delivered' : 'sent',
      isInternal,
      createdAt: new Date().toISOString(),
    };

    conv.messages.push(msg);
    if (!isInternal) {
      conv.lastMessageAt = msg.createdAt;
      if (senderType === 'customer') {
        conv.unreadCount = (conv.unreadCount || 0) + 1;
        if (conv.status === 'resolved') conv.status = 'open';
        if (!conv.assignedAgentId) conv.waitingRoom = true;
      } else {
        conv.unreadCount = 0;
      }
      if (contact) {
        contact.lastActiveAt = msg.createdAt;
      }
    }
    save();
    return { conversation: conv, message: msg };
  }

  function evaluateIncomingAutomations(conv, incomingText) {
    const triggered = [];
    const lower = String(incomingText || '').toLowerCase();

    for (const bot of state.chatbots) {
      if (!bot.isActive) continue;
      if (bot.channelIds?.length && !bot.channelIds.includes(conv.channelId)) continue;
      const matched = (bot.triggers || []).some((trg) => {
        if (!['chat-in', 'last-message-customer', 'last-message', 'interactive-message'].includes(trg.type)) {
          return false;
        }
        const kws = (trg.keywords || []).map((k) => String(k).toLowerCase()).filter(Boolean);
        if (!kws.length) return true;
        return trg.matchMode === 'exact'
          ? kws.some((kw) => lower === kw)
          : kws.some((kw) => lower.includes(kw));
      });
      if (!matched) continue;

      for (const act of bot.actions || []) {
        if (act.type === 'add-label' && act.value && !conv.labelIds.includes(act.value)) {
          conv.labelIds.push(act.value);
          const contact = state.contacts.find((c) => c.id === conv.contactId);
          if (contact && !contact.labelIds.includes(act.value)) contact.labelIds.push(act.value);
        } else if (act.type === 'assign-agent' && act.value) {
          conv.assignedAgentId = act.value;
          conv.waitingRoom = false;
        } else if (act.type === 'send-text' && act.value) {
          const autoMsg = {
            id: makeId('msg'),
            senderType: 'agent',
            senderName: `Chatbot · ${bot.name}`,
            type: 'text',
            text: act.value,
            status: 'sent',
            isInternal: false,
            createdAt: new Date().toISOString(),
          };
          conv.messages.push(autoMsg);
          triggered.push({ kind: 'chatbot', botName: bot.name, message: autoMsg });
        } else if (act.type === 'send-interactive' && act.value) {
          const tpl = state.interactiveMessages.find((im) => im.id === act.value);
          if (tpl) {
            const autoMsg = {
              id: makeId('msg'),
              senderType: 'agent',
              senderName: `Chatbot · ${bot.name}`,
              type: 'interactive',
              text: tpl.body,
              interactive: tpl,
              status: 'sent',
              isInternal: false,
              createdAt: new Date().toISOString(),
            };
            conv.messages.push(autoMsg);
            triggered.push({ kind: 'chatbot', botName: bot.name, message: autoMsg });
          }
        }
      }
      break;
    }

    if (triggered.length === 0 && state.autoResponse?.online?.enabled) {
      const autoMsg = {
        id: makeId('msg'),
        senderType: 'agent',
        senderName: 'Balasan Otomatis',
        type: 'text',
        text: state.autoResponse.online.message,
        status: 'sent',
        isInternal: false,
        createdAt: new Date().toISOString(),
      };
      conv.messages.push(autoMsg);
      triggered.push({ kind: 'auto-response', message: autoMsg });
    }

    if (triggered.length > 0) {
      conv.lastMessageAt = new Date().toISOString();
      save();
    }
    return triggered;
  }

  function listContacts(filters = {}) {
    const q = String(filters.q || '').trim().toLowerCase();
    const channelId = String(filters.channelId || '');
    const labelId = String(filters.labelId || '');
    return state.contacts.filter((c) => {
      if (channelId && c.channelId !== channelId && c.channelType !== channelId) return false;
      if (labelId && !(c.labelIds || []).includes(labelId)) return false;
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.email || ''} ${c.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function createContact(payload = {}) {
    const channel = state.channels.find((c) => c.id === payload.channelId) || state.channels[0];
    const now = new Date().toISOString();
    const contact = {
      id: makeId('cnt'),
      name: String(payload.name || 'Kontak Baru').trim(),
      phone: String(payload.phone || '').trim(),
      email: String(payload.email || '').trim(),
      channelId: channel.id,
      channelType: payload.channelType || channel.type,
      labelIds: Array.isArray(payload.labelIds) ? [...new Set(payload.labelIds)] : [],
      notes: String(payload.notes || '').trim(),
      alamat: String(payload.alamat || '').trim(),
      tanggalLahir: String(payload.tanggalLahir || '').trim(),
      perusahaan: String(payload.perusahaan || '').trim(),
      jabatan: String(payload.jabatan || '').trim(),
      lastActiveAt: now,
      createdAt: now,
    };
    state.contacts.unshift(contact);
    save();
    return contact;
  }

  function updateContact(id, patch = {}) {
    const contact = state.contacts.find((c) => c.id === id);
    if (!contact) return null;
    if (patch.name !== undefined) contact.name = String(patch.name).trim();
    if (patch.phone !== undefined) contact.phone = String(patch.phone).trim();
    if (patch.email !== undefined) contact.email = String(patch.email).trim();
    if (patch.notes !== undefined) contact.notes = String(patch.notes).trim();
    if (patch.alamat !== undefined) contact.alamat = String(patch.alamat).trim();
    if (patch.tanggalLahir !== undefined) contact.tanggalLahir = String(patch.tanggalLahir).trim();
    if (patch.perusahaan !== undefined) contact.perusahaan = String(patch.perusahaan).trim();
    if (patch.jabatan !== undefined) contact.jabatan = String(patch.jabatan).trim();
    if (patch.channelId) {
      const ch = state.channels.find((c) => c.id === patch.channelId);
      if (ch) {
        contact.channelId = ch.id;
        contact.channelType = ch.type;
      }
    }
    if (Array.isArray(patch.labelIds)) {
      contact.labelIds = [...new Set(patch.labelIds)];
      for (const conv of state.conversations) {
        if (conv.contactId === contact.id) {
          conv.labelIds = [...contact.labelIds];
        }
      }
    }
    save();
    return contact;
  }

  function deleteContact(id) {
    const idx = state.contacts.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    state.contacts.splice(idx, 1);
    save();
    return true;
  }

  function exportContactsCsv() {
    const header = [
      'Nama',
      'Telepon',
      'Email',
      'Saluran',
      'Label',
      'Catatan',
      'Alamat',
      'Tanggal Lahir',
      'Perusahaan',
      'Jabatan',
    ];
    const lines = [header.join(',')];
    for (const c of state.contacts) {
      const labelNames = (c.labelIds || [])
        .map((lid) => state.labels.find((l) => l.id === lid)?.name || lid)
        .join(';');
      lines.push(
        [
          escapeCsvCell(c.name),
          escapeCsvCell(c.phone),
          escapeCsvCell(c.email),
          escapeCsvCell(c.channelType),
          escapeCsvCell(labelNames),
          escapeCsvCell(c.notes),
          escapeCsvCell(c.alamat || ''),
          escapeCsvCell(c.tanggalLahir || ''),
          escapeCsvCell(c.perusahaan || ''),
          escapeCsvCell(c.jabatan || ''),
        ].join(',')
      );
    }
    return lines.join('\r\n');
  }

  function importContactsCsv(csvText) {
    const rows = parseCsvRows(csvText);
    if (rows.length === 0) return { imported: 0, contacts: [] };
    const firstRowLower = rows[0].map((v) => v.toLowerCase());
    const hasHeader =
      firstRowLower.includes('nama') ||
      firstRowLower.includes('name') ||
      firstRowLower.includes('telepon') ||
      firstRowLower.includes('phone');
    const dataRows = hasHeader ? rows.slice(1) : rows;
    const imported = [];
    for (const r of dataRows) {
      const name = (r[0] || '').trim();
      const phone = (r[1] || '').trim();
      if (!name && !phone) continue;
      const email = (r[2] || '').trim();
      const channelHint = (r[3] || '').trim().toLowerCase();
      const matchedCh =
        state.channels.find(
          (c) => c.type === channelHint || c.name.toLowerCase().includes(channelHint)
        ) || state.channels[0];
      const rawLabels = (r[4] || '')
        .split(/[;|]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const labelIds = [];
      for (const lblName of rawLabels) {
        const found = state.labels.find((l) => l.name.toLowerCase() === lblName.toLowerCase());
        if (found) labelIds.push(found.id);
      }
      const notes = (r[5] || '').trim();
      const alamat = (r[6] || '').trim();
      const tanggalLahir = (r[7] || '').trim();
      const perusahaan = (r[8] || '').trim();
      const jabatan = (r[9] || '').trim();
      imported.push(
        createContact({
          name: name || phone,
          phone,
          email,
          channelId: matchedCh.id,
          channelType: matchedCh.type,
          labelIds,
          notes,
          alamat,
          tanggalLahir,
          perusahaan,
          jabatan,
        })
      );
    }
    return { imported: imported.length, contacts: imported };
  }

  function createLabel(payload = {}) {
    const label = {
      id: makeId('lbl'),
      name: String(payload.name || 'Label Baru').trim(),
      color: String(payload.color || '#A66E43').trim(),
    };
    state.labels.push(label);
    save();
    return label;
  }

  function updateLabel(id, patch = {}) {
    const label = state.labels.find((l) => l.id === id);
    if (!label) return null;
    if (patch.name !== undefined) label.name = String(patch.name).trim();
    if (patch.color !== undefined) label.color = String(patch.color).trim();
    save();
    return label;
  }

  function deleteLabel(id) {
    const idx = state.labels.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    state.labels.splice(idx, 1);
    for (const c of state.contacts) {
      c.labelIds = (c.labelIds || []).filter((lid) => lid !== id);
    }
    for (const conv of state.conversations) {
      conv.labelIds = (conv.labelIds || []).filter((lid) => lid !== id);
    }
    save();
    return true;
  }

  function createPipeline(payload = {}) {
    const rawStages = Array.isArray(payload.stages) && payload.stages.length > 0
      ? payload.stages
      : ['Prospek Baru', 'Kualifikasi', 'Penawaran', 'Closing'];
    const palette = ['#8D5A34', '#A66E43', '#C69763', '#6D4C41', '#3E2723'];
    const pipeline = {
      id: makeId('pipe'),
      name: String(payload.name || 'Pipeline Baru').trim(),
      description: String(payload.description || '').trim(),
      stages: rawStages.map((s, idx) =>
        typeof s === 'string'
          ? { id: makeId('stg'), name: s.trim() || `Stage ${idx + 1}`, color: palette[idx % palette.length] }
          : { id: s.id || makeId('stg'), name: String(s.name || `Stage ${idx + 1}`).trim(), color: s.color || palette[idx % palette.length] }
      ),
    };
    state.pipelines.push(pipeline);
    save();
    return pipeline;
  }

  function createLead(payload = {}) {
    const pipeline = state.pipelines.find((p) => p.id === payload.pipelineId) || state.pipelines[0];
    const stage = pipeline.stages.find((s) => s.id === payload.stageId) || pipeline.stages[0];
    const now = new Date().toISOString();
    const lead = {
      id: makeId('lead'),
      pipelineId: pipeline.id,
      stageId: stage.id,
      contactId: payload.contactId || state.contacts[0]?.id || '',
      conversationId: payload.conversationId || null,
      title: String(payload.title || 'Prospek Baru').trim(),
      value: Math.max(0, Number(payload.value || 0)),
      status: ['open', 'won', 'lost'].includes(payload.status) ? payload.status : 'open',
      assignedAgentId: payload.assignedAgentId || state.agents[0]?.id || null,
      notes: String(payload.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    state.leads.unshift(lead);
    save();
    return lead;
  }

  function updateLead(id, patch = {}) {
    const lead = state.leads.find((l) => l.id === id);
    if (!lead) return null;
    if (patch.pipelineId) lead.pipelineId = patch.pipelineId;
    if (patch.stageId) lead.stageId = patch.stageId;
    if (patch.title !== undefined) lead.title = String(patch.title).trim();
    if (patch.value !== undefined) lead.value = Math.max(0, Number(patch.value) || 0);
    if (patch.status && ['open', 'won', 'lost'].includes(patch.status)) lead.status = patch.status;
    if (patch.assignedAgentId !== undefined) lead.assignedAgentId = patch.assignedAgentId || null;
    if (patch.notes !== undefined) lead.notes = String(patch.notes).trim();
    lead.updatedAt = new Date().toISOString();
    save();
    return lead;
  }

  function deleteLead(id) {
    const idx = state.leads.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    state.leads.splice(idx, 1);
    save();
    return true;
  }

  function computeCampaignTargets(labelIds = [], excludeLabelIds = []) {
    const inc = new Set(labelIds || []);
    const exc = new Set(excludeLabelIds || []);
    return state.contacts.filter((c) => {
      const cLabels = c.labelIds || [];
      if (exc.size > 0 && cLabels.some((l) => exc.has(l))) return false;
      if (inc.size === 0) return true;
      return cLabels.some((l) => inc.has(l));
    });
  }

  function createCampaign(payload = {}) {
    const dryRun = payload.dryRun !== undefined ? Boolean(payload.dryRun) : true;
    const labelIds = Array.isArray(payload.labelIds) ? payload.labelIds : [];
    const excludeLabelIds = Array.isArray(payload.excludeLabelIds) ? payload.excludeLabelIds : [];
    const targets = computeCampaignTargets(labelIds, excludeLabelIds);
    const mode = payload.action === 'draft' ? 'draft' : dryRun ? 'simulated' : payload.broadcastTime ? 'pending' : 'sent';

    const campaign = {
      id: makeId('cmp'),
      title: String(payload.title || 'Kampanye Siaran Baru').trim(),
      channelId: payload.channelId || state.channels[0]?.id || 'ch-wa-1',
      templateId: String(payload.templateId || ''),
      message: String(payload.message || '').trim(),
      labelIds,
      excludeLabelIds,
      broadcastTime: String(payload.broadcastTime || 'Segera (WIB)').trim(),
      delaySeconds: Math.max(1, Number(payload.delaySeconds || 8)),
      dryRun,
      status: mode,
      stats: {
        totalTarget: targets.length,
        sentCount: mode === 'simulated' || mode === 'sent' ? targets.length : 0,
        deliveredCount: mode === 'simulated' || mode === 'sent' ? targets.length : 0,
        readCount: 0,
      },
      createdAt: new Date().toISOString(),
    };
    state.campaigns.unshift(campaign);
    save();
    return { campaign, targetContacts: targets.map((t) => ({ id: t.id, name: t.name, phone: t.phone })) };
  }

  function executeCampaign(id, options = {}) {
    const cmp = state.campaigns.find((c) => c.id === id);
    if (!cmp) return null;
    const dryRun = options.dryRun !== undefined ? Boolean(options.dryRun) : Boolean(cmp.dryRun);
    const targets = computeCampaignTargets(cmp.labelIds, cmp.excludeLabelIds);
    cmp.dryRun = dryRun;
    cmp.status = dryRun ? 'simulated' : 'sent';
    cmp.stats = {
      totalTarget: targets.length,
      sentCount: targets.length,
      deliveredCount: targets.length,
      readCount: dryRun ? 0 : Math.floor(targets.length * 0.7),
    };
    save();
    return { campaign: cmp, targetContacts: targets.map((t) => ({ id: t.id, name: t.name, phone: t.phone })) };
  }

  function deleteCampaign(id) {
    const idx = state.campaigns.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    state.campaigns.splice(idx, 1);
    save();
    return true;
  }

  function updateAutoResponse(patch = {}) {
    state.autoResponse = {
      timezone: patch.timezone || state.autoResponse.timezone || 'Asia/Jakarta',
      online: {
        ...state.autoResponse.online,
        ...(patch.online || {}),
      },
      offline: {
        ...state.autoResponse.offline,
        ...(patch.offline || {}),
      },
    };
    save();
    return state.autoResponse;
  }

  function upsertChatAutomation(payload = {}, id = null) {
    if (id) {
      const existing = state.chatAutomations.find((a) => a.id === id);
      if (!existing) return null;
      Object.assign(existing, {
        name: payload.name !== undefined ? String(payload.name).trim() : existing.name,
        channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : existing.channelIds,
        triggerType: payload.triggerType || existing.triggerType,
        keywords: Array.isArray(payload.keywords) ? payload.keywords : existing.keywords,
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive,
        messages: Array.isArray(payload.messages) ? payload.messages : existing.messages,
      });
      save();
      return existing;
    }
    const item = {
      id: makeId('auto'),
      name: String(payload.name || 'Otomasi Baru').trim(),
      channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : ['ch-wa-1'],
      triggerType: payload.triggerType || 'keyword',
      keywords: Array.isArray(payload.keywords) ? payload.keywords : [],
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      messages: Array.isArray(payload.messages) ? payload.messages : [],
    };
    state.chatAutomations.unshift(item);
    save();
    return item;
  }

  function deleteChatAutomation(id) {
    const idx = state.chatAutomations.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    state.chatAutomations.splice(idx, 1);
    save();
    return true;
  }

  function upsertChatbot(payload = {}, id = null) {
    if (id) {
      const existing = state.chatbots.find((b) => b.id === id);
      if (!existing) return null;
      Object.assign(existing, {
        name: payload.name !== undefined ? String(payload.name).trim() : existing.name,
        channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : existing.channelIds,
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive,
        triggers: Array.isArray(payload.triggers) ? payload.triggers : existing.triggers,
        actions: Array.isArray(payload.actions) ? payload.actions : existing.actions,
      });
      save();
      return existing;
    }
    const bot = {
      id: makeId('bot'),
      name: String(payload.name || 'Flow Chatbot Baru').trim(),
      channelIds: Array.isArray(payload.channelIds) ? payload.channelIds : ['ch-wa-1'],
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      triggers: Array.isArray(payload.triggers) ? payload.triggers : [],
      actions: Array.isArray(payload.actions) ? payload.actions : [],
    };
    state.chatbots.unshift(bot);
    save();
    return bot;
  }

  function deleteChatbot(id) {
    const idx = state.chatbots.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    state.chatbots.splice(idx, 1);
    save();
    return true;
  }

  function upsertQuickReply(payload = {}, id = null) {
    if (id) {
      const existing = state.quickReplies.find((q) => q.id === id);
      if (!existing) return null;
      if (payload.alias !== undefined) {
        const clean = String(payload.alias).trim();
        existing.alias = clean.startsWith('/') ? clean : `/${clean}`;
      }
      if (payload.title !== undefined) existing.title = String(payload.title).trim();
      if (payload.text !== undefined) existing.text = String(payload.text).trim();
      save();
      return existing;
    }
    const rawAlias = String(payload.alias || '/balas').trim();
    const item = {
      id: makeId('qr'),
      alias: rawAlias.startsWith('/') ? rawAlias : `/${rawAlias}`,
      title: String(payload.title || 'Balasan Cepat').trim(),
      text: String(payload.text || '').trim(),
    };
    state.quickReplies.unshift(item);
    save();
    return item;
  }

  function deleteQuickReply(id) {
    const idx = state.quickReplies.findIndex((q) => q.id === id);
    if (idx === -1) return false;
    state.quickReplies.splice(idx, 1);
    save();
    return true;
  }

  function createWaTemplate(payload = {}) {
    const item = {
      id: makeId('watpl'),
      name: String(payload.name || 'template_baru').trim().toLowerCase().replace(/\s+/g, '_'),
      category: payload.category || 'UTILITY',
      language: payload.language || 'id',
      status: ['APPROVED', 'PENDING', 'REJECTED'].includes(payload.status) ? payload.status : 'PENDING',
      header: String(payload.header || '').trim(),
      body: String(payload.body || '').trim(),
      footer: String(payload.footer || '').trim(),
      insights: { sent: 0, delivered: 0, read: 0, clicked: 0 },
      createdAt: new Date().toISOString(),
    };
    state.waTemplates.unshift(item);
    save();
    return item;
  }

  function deleteWaTemplate(id) {
    const idx = state.waTemplates.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    state.waTemplates.splice(idx, 1);
    save();
    return true;
  }

  function createInteractiveMessage(payload = {}) {
    const kind = payload.kind === 'list' ? 'list' : 'button';
    const item = {
      id: makeId('int'),
      name: String(payload.name || 'Pesan Interaktif Baru').trim(),
      kind,
      title: String(payload.title || '').trim(),
      body: String(payload.body || '').trim(),
      footer: String(payload.footer || '').trim(),
      ...(kind === 'button'
        ? {
            buttons: (Array.isArray(payload.buttons) ? payload.buttons : [])
              .slice(0, 3)
              .map((b, i) => ({ id: b.id || `b-${i + 1}`, label: String(b.label || `Tombol ${i + 1}`).trim() })),
          }
        : {
            buttonText: String(payload.buttonText || 'Pilih Menu').trim(),
            sections: Array.isArray(payload.sections) ? payload.sections : [],
          }),
    };
    state.interactiveMessages.unshift(item);
    save();
    return item;
  }

  function deleteInteractiveMessage(id) {
    const idx = state.interactiveMessages.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    state.interactiveMessages.splice(idx, 1);
    save();
    return true;
  }

  function addWaSession(payload = {}) {
    const id = String(payload.id || makeId('wa'))
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-');
    const session = {
      id,
      name: String(payload.name || 'Perangkat WA Baru').trim(),
      phone: String(payload.phone || '').trim(),
      status: 'disconnected',
      updatedAt: new Date().toISOString(),
    };
    state.waSessions.push(session);
    save();
    return session;
  }

  function updateWaSession(id, patch = {}) {
    const s = state.waSessions.find((item) => item.id === id);
    if (!s) return null;
    if (patch.name !== undefined) s.name = String(patch.name).trim();
    if (patch.phone !== undefined) s.phone = String(patch.phone).trim();
    if (patch.status !== undefined) s.status = patch.status;
    s.updatedAt = new Date().toISOString();
    save();
    return s;
  }

  function deleteWaSession(id) {
    const idx = state.waSessions.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    state.waSessions.splice(idx, 1);
    save();
    return true;
  }

  function updateAiSettings(patch = {}) {
    state.aiSettings = {
      ...state.aiSettings,
      ...(patch.enabled !== undefined ? { enabled: Boolean(patch.enabled) } : {}),
      ...(patch.primaryModel ? { primaryModel: String(patch.primaryModel).trim() } : {}),
      ...(patch.fallbackModel ? { fallbackModel: String(patch.fallbackModel).trim() } : {}),
      ...(patch.businessName !== undefined ? { businessName: String(patch.businessName).trim() } : {}),
      ...(patch.persona !== undefined ? { persona: String(patch.persona).trim() } : {}),
      ...(patch.tone ? { tone: String(patch.tone).trim() } : {}),
      ...(patch.autoSuggest !== undefined ? { autoSuggest: Boolean(patch.autoSuggest) } : {}),
    };
    save();
    return state.aiSettings;
  }

  function buildReports(filters = {}) {
    const fromMs = filters.from ? new Date(filters.from).getTime() : 0;
    const toMs = filters.to ? new Date(`${filters.to}T23:59:59.999Z`).getTime() : Number.POSITIVE_INFINITY;

    const inRange = (iso) => {
      const t = new Date(iso || 0).getTime();
      if (Number.isNaN(t)) return true;
      return t >= fromMs && t <= toMs;
    };

    const convs = state.conversations.filter((c) => inRange(c.lastMessageAt));
    const leads = state.leads.filter((l) => inRange(l.createdAt));

    let incomingMessages = 0;
    let outgoingMessages = 0;
    let totalResponseSec = 0;
    let responseCount = 0;

    for (const c of convs) {
      if (typeof c.firstResponseSeconds === 'number') {
        totalResponseSec += c.firstResponseSeconds;
        responseCount += 1;
      }
      for (const m of c.messages || []) {
        if (m.isInternal) continue;
        if (m.senderType === 'customer') incomingMessages += 1;
        else outgoingMessages += 1;
      }
    }

    const resolvedConversations = convs.filter((c) => c.status === 'resolved').length;
    const wonLeads = leads.filter((l) => l.status === 'won');
    const conversionRate = leads.length > 0 ? Math.round((wonLeads.length / leads.length) * 100) : 0;

    const channelPerformance = state.channels.map((ch) => {
      const chConvs = convs.filter((c) => c.channelId === ch.id);
      const msgs = chConvs.reduce((acc, c) => acc + (c.messages || []).filter((m) => !m.isInternal).length, 0);
      return {
        channelId: ch.id,
        channelName: ch.name,
        channelType: ch.type,
        conversations: chConvs.length,
        resolved: chConvs.filter((c) => c.status === 'resolved').length,
        messages: msgs,
      };
    });

    const agentPerformance = state.agents.map((ag) => {
      const agConvs = convs.filter((c) => c.assignedAgentId === ag.id);
      const avgSec = agConvs.length
        ? Math.round(agConvs.reduce((acc, c) => acc + (c.firstResponseSeconds || 60), 0) / agConvs.length)
        : 0;
      const agLeadsWon = leads.filter((l) => l.assignedAgentId === ag.id && l.status === 'won');
      return {
        agentId: ag.id,
        agentName: ag.name,
        role: ag.role,
        assigned: agConvs.length,
        resolved: agConvs.filter((c) => c.status === 'resolved').length,
        avgResponseSeconds: avgSec,
        wonValue: agLeadsWon.reduce((acc, l) => acc + (l.value || 0), 0),
      };
    });

    const pipelineBreakdown = state.pipelines.map((p) => {
      const pLeads = leads.filter((l) => l.pipelineId === p.id);
      return {
        pipelineId: p.id,
        pipelineName: p.name,
        total: pLeads.length,
        open: pLeads.filter((l) => l.status === 'open').length,
        won: pLeads.filter((l) => l.status === 'won').length,
        lost: pLeads.filter((l) => l.status === 'lost').length,
        totalValue: pLeads.reduce((acc, l) => acc + (l.value || 0), 0),
        wonValue: pLeads.filter((l) => l.status === 'won').reduce((acc, l) => acc + (l.value || 0), 0),
      };
    });

    return {
      kpi: {
        totalConversations: convs.length,
        incomingMessages,
        outgoingMessages,
        avgResponseSeconds: responseCount ? Math.round(totalResponseSec / responseCount) : 0,
        resolvedTickets: resolvedConversations,
        pipelineConversionRate: conversionRate,
        wonDealValue: wonLeads.reduce((acc, l) => acc + (l.value || 0), 0),
      },
      channelPerformance,
      agentPerformance,
      pipelineBreakdown,
      waTemplateInsights: state.waTemplates.map((t) => ({
        id: t.id,
        name: t.name,
        status: t.status,
        category: t.category,
        insights: t.insights,
      })),
    };
  }

  return {
    getState,
    save,
    listConversations,
    updateConversation,
    addMessage,
    evaluateIncomingAutomations,
    listContacts,
    createContact,
    updateContact,
    deleteContact,
    exportContactsCsv,
    importContactsCsv,
    createLabel,
    updateLabel,
    deleteLabel,
    createPipeline,
    createLead,
    updateLead,
    deleteLead,
    createCampaign,
    executeCampaign,
    deleteCampaign,
    updateAutoResponse,
    upsertChatAutomation,
    deleteChatAutomation,
    upsertChatbot,
    deleteChatbot,
    upsertQuickReply,
    deleteQuickReply,
    createWaTemplate,
    deleteWaTemplate,
    createInteractiveMessage,
    deleteInteractiveMessage,
    addWaSession,
    updateWaSession,
    deleteWaSession,
    updateAiSettings,
    buildReports,
  };
}
