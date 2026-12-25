const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.5-flash';

export function buildLocalSmartSuggestion({ contactName, lastCustomerText, businessName, persona }) {
  const name = contactName || 'Kak';
  const brand = businessName || 'Urus Chat Sidiq';
  const text = (lastCustomerText || '').toLowerCase();

  if (/harga|daftar|katalog|berapa|pricelist|paket/.test(text)) {
    return `Halo ${name}, terima kasih sudah menghubungi ${brand}. Untuk katalog & daftar harga terbaru kami tersedia paket retail mulai Rp85.000 dan paket reseller hemat hingga 25%. Apakah ${name} ingin kami kirimkan katalog lengkap atau ada varian tertentu yang sedang dicari?`;
  }
  if (/ongkir|kirim|ekspedisi|resi|sampai|cod/.test(text)) {
    return `Halo ${name}, pengiriman dari gudang Jakarta tersedia via JNE, J&T, SiCepat, dan Instant (GoSend/GrabExpress) untuk area Jabodetabek. Boleh infokan kecamatan tujuan supaya kami cek estimasi ongkir dan waktu sampainya?`;
  }
  if (/komplain|rusak|bocor|salah|kurang|kecewa|retur/.test(text)) {
    return `Mohon maaf atas ketidaknyamanannya, ${name}. Kami di ${brand} siap bantu selesaikan segera. Boleh kirimkan nomor pesanan dan foto/video kondisi paket agar tim kami proses penggantian atau solusi terbaik hari ini?`;
  }
  if (/reseller|agen|grosir|mitra|kerja sama|b2b/.test(text)) {
    return `Halo ${name}, senang sekali mendengar ketertarikan untuk bermitra bersama ${brand}! Paket Reseller kami mulai dari minimal 20 pcs dengan dukungan materi promosi dan harga khusus. Boleh infokan domisili dan rencana jumlah order awalnya?`;
  }
  if (/bayar|transfer|rekening|invoice|qris|lunas/.test(text)) {
    return `Baik ${name}, terima kasih atas konfirmasinya. Silakan selesaikan pembayaran melalui QRIS atau rekening resmi ${brand}, lalu kirimkan bukti transfer di chat ini agar pesanan langsung kami prioritaskan untuk diproses.`;
  }

  const personaHint = persona ? ' Kami siap melayani kebutuhan Anda dengan cepat.' : '';
  return `Halo ${name}, terima kasih sudah menghubungi ${brand}!${personaHint} Pesan Anda sudah kami terima. Boleh dibantu detail produk atau kendala yang ingin ditanyakan agar kami dapat memberikan solusi paling tepat?`;
}

async function callGeminiModel({ apiKey, model, prompt, fetchImpl }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 280,
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }
    const data = await res.json();
    const candidateText = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text || '')
      .join('')
      .trim();
    if (!candidateText) {
      throw new Error('Empty Gemini response');
    }
    return candidateText;
  } finally {
    clearTimeout(timer);
  }
}

export function createAiEngine({ env, fetchImpl = globalThis.fetch } = {}) {
  async function generateReplySuggestion({ conversation, contact, messages, aiSettings }) {
    const recentMessages = (messages || [])
      .filter((m) => !m.isInternal)
      .slice(-8);
    const lastCustomer = [...recentMessages]
      .reverse()
      .find((m) => m.senderType === 'customer');
    const lastCustomerText = lastCustomer?.text || recentMessages.at(-1)?.text || '';

    const businessName = aiSettings?.businessName || 'Urus Chat Sidiq';
    const persona = aiSettings?.persona || 'Asisten CS profesional berbahasa Indonesia yang ramah, ringkas, dan solutif.';
    const primaryModel = aiSettings?.primaryModel || PRIMARY_MODEL;
    const fallbackModel = aiSettings?.fallbackModel || FALLBACK_MODEL;

    const apiKey = env?.getGeminiApiKey ? env.getGeminiApiKey() : '';
    if (!apiKey || aiSettings?.enabled === false || typeof fetchImpl !== 'function') {
      return {
        suggestion: buildLocalSmartSuggestion({
          contactName: contact?.name,
          lastCustomerText,
          businessName,
          persona,
        }),
        modelUsed: 'local-smart-fallback',
        source: 'fallback',
      };
    }

    const transcript = recentMessages
      .map((m) => `${m.senderType === 'customer' ? 'Pelanggan' : 'Agen'}: ${m.text || '[media/interaktif]'}`)
      .join('\n');

    const prompt = [
      `Kamu adalah AI Copilot CS untuk bisnis "${businessName}".`,
      `Persona: ${persona}`,
      `Nama pelanggan: ${contact?.name || 'Pelanggan'}`,
      `Saluran: ${conversation?.channelType || 'whatsapp'}`,
      'Riwayat percakapan terbaru:',
      transcript || '(Belum ada pesan)',
      '',
      'Buat SATU draf balasan siap kirim dalam Bahasa Indonesia yang sopan, hangat, singkat (2-4 kalimat), dan langsung menjawab kebutuhan pelanggan tanpa tanda kutip pembuka/penutup.',
    ].join('\n');

    for (const model of [primaryModel, fallbackModel]) {
      try {
        const text = await callGeminiModel({ apiKey, model, prompt, fetchImpl });
        return {
          suggestion: text,
          modelUsed: model,
          source: 'gemini',
        };
      } catch {
        // Fallback ke model berikutnya atau fallback lokal tanpa pernah mencetak API key
      }
    }

    return {
      suggestion: buildLocalSmartSuggestion({
        contactName: contact?.name,
        lastCustomerText,
        businessName,
        persona,
      }),
      modelUsed: 'local-smart-fallback',
      source: 'fallback',
    };
  }

  return {
    generateReplySuggestion,
    buildLocalSmartSuggestion,
  };
}
