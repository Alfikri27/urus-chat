'use client';

import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { contactPhone } from '@/lib/phone';
import type { Contact } from '@/lib/types';

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Halaman tanpa izin clipboard (mis. HTTP): pakai textarea sementara.
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export function ContactPhone({ contact, className = '' }: { contact: Contact | null | undefined; className?: string }) {
  const [copied, setCopied] = useState('');
  const { phone, label, waLink } = contactPhone(contact);
  const button =
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#6D4C41] hover:border-[#16A34A] hover:text-[#15803D]';

  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-1 ${className}`} data-testid="contact-phone">
      <span className={phone ? 'whitespace-nowrap text-[#374151]' : 'break-words leading-tight text-[#8D6E63]'}>
        {label}
      </span>
      {phone && (
        <>
          <button
            type="button"
            className={button}
            aria-label="Salin nomor"
            title={copied === phone ? 'Tersalin' : 'Salin nomor'}
            onClick={async () => {
              if (!(await copyText(phone))) return;
              setCopied(phone);
              setTimeout(() => setCopied(''), 1500);
            }}
          >
            {copied === phone ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className={button}
            aria-label="Buka di WhatsApp"
            title="Buka di WhatsApp"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </>
      )}
    </div>
  );
}
