'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { ConfirmRequest } from '@/lib/types';

interface ConfirmModalProps {
  request: ConfirmRequest | null;
  onClose: () => void;
}

export function ConfirmModal({ request, onClose }: ConfirmModalProps) {
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, submitting, onClose]);

  useBackLayer(Boolean(request), () => (submitting ? false : onClose()));

  if (!request) return null;

  const isDanger = request.variant === 'danger';

  async function handleConfirm() {
    if (!request) return;
    setSubmitting(true);
    try {
      await request.onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] bg-[#F9FAFB] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isDanger
                  ? 'bg-red-100 text-red-600'
                  : 'bg-[#DCFCE7] text-[#16A34A]'
              }`}
            >
              {isDanger ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            </div>
            <h3
              id="confirm-modal-title"
              className="text-base font-semibold text-[#111827] leading-snug"
            >
              {request.title}
            </h3>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1 text-[#6B7280] hover:bg-gray-100 hover:text-[#111827] transition-colors"
            aria-label="Tutup modal konfirmasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-[#374151] leading-relaxed whitespace-pre-line">
            {request.message}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#374151] hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {request.cancelLabel || 'Batal'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-50 ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#16A34A] hover:bg-[#15803D]'
            }`}
          >
            {submitting ? 'Memproses...' : request.confirmLabel || 'Ya, Lanjutkan'}
          </button>
        </div>
      </div>
    </div>
  );
}
