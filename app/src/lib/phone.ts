import type { Contact } from './types';

export const HIDDEN_PHONE_LABEL = 'Nomor disembunyikan WhatsApp';
export const NO_PHONE_LABEL = 'Nomor tidak tersedia';

/** Nomor E.164 dari teks nomor. LID, JID, "+62", dan teks lain menghasilkan ''. */
export function toE164(value: string | null | undefined): string {
  const raw = String(value || '').trim();
  if (!raw || !/^\+?[\d\s().-]+$/.test(raw)) return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  if (digits.length < 8 || digits.length > 15 || digits.startsWith('0') || digits.startsWith('620')) return '';
  return `+${digits}`;
}

export function contactPhone(contact: Pick<Contact, 'phone' | 'lid'> | null | undefined) {
  const phone = toE164(contact?.phone);
  if (phone) return { phone, label: phone, waLink: `https://wa.me/${phone.slice(1)}` };
  const hidden = Boolean(contact?.lid) || String(contact?.phone || '').endsWith('@lid');
  // Isian manual yang tidak dikenali tetap ditampilkan, tanpa tombol salin/wa.me.
  const manual = String(contact?.phone || '');
  const label = hidden
    ? HIDDEN_PHONE_LABEL
    : manual && !manual.includes('@') && manual.replace(/\D/g, '').length > 2
      ? manual
      : NO_PHONE_LABEL;
  return { phone: '', label, waLink: '' };
}
