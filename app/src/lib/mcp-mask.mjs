/**
 * Penyamaran data sensitif. Dipakai bersama oleh worker/mcp-snapshot.mjs (saat menulis snapshot)
 * dan mcp-data.ts (lapis kedua saat membaca). Semua fungsi aman dipanggil dua kali.
 */
const ALREADY_PHONE = /^(\d{4})?\*{4}(\d{4})?$/;
const EMAIL = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]+/g;
// Hanya deretan angka berawalan +, 0, atau 62 supaya tanggal dan nilai rupiah tidak ikut tersamar.
const PHONE = /(?<![A-Za-z0-9])(?:\+|0|62)[\d\s().-]{6,}\d/g;

/** '+62 812-3456-1234' -> '0812****1234' */
export function maskPhone(value) {
  const raw = String(value ?? '').trim();
  if (!raw || ALREADY_PHONE.test(raw)) return raw;
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('62')) digits = `0${digits.slice(2)}`;
  return digits.length < 9 ? '****' : `${digits.slice(0, 4)}****${digits.slice(-4)}`;
}

/** 'ayu@domain.id' -> 'a***@domain.id' */
export function maskEmail(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const at = raw.lastIndexOf('@');
  return at < 1 ? '***' : `${raw[0]}***${raw.slice(at)}`;
}

/** Samarkan email/nomor telepon yang terselip di teks bebas (nama, judul). */
export function scrub(value) {
  return String(value ?? '')
    .replace(EMAIL, (m) => maskEmail(m))
    .replace(PHONE, (m) => (m.replace(/\D/g, '').length >= 9 ? maskPhone(m) : m));
}

/** 'Ayu Kartika' -> 'A*** K***' */
export function maskName(value) {
  return String(value ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => `${word[0]}***`)
    .join(' ');
}
