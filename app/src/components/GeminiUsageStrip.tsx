'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import { useCallback, useEffect, useState } from 'react';
import { workerRequest } from '@/lib/api-client';
import {
  USAGE_REFRESH_EVENT,
  actualCostIdr,
  billingStatusLabel,
  costUnknown,
  formatCount,
  formatIdr,
  formatSince,
  writeCachedUsage,
  type GeminiBillingStatus,
  type GeminiUsage,
} from '@/lib/gemini-cost';
import type { ConfirmRequest } from '@/lib/types';

const STATUS_OPTS: Array<{ id: GeminiBillingStatus; label: string }> = [
  { id: 'gratis', label: 'Gratis' },
  { id: 'berbayar', label: 'Berbayar' },
  { id: 'belum', label: 'Belum diverifikasi' },
];

export function GeminiUsageStrip({
  testId,
  workerUrl,
  requestConfirm,
  compact = false,
}: {
  testId: string;
  workerUrl: string;
  requestConfirm?: (c: ConfirmRequest) => void;
  compact?: boolean;
}) {
  const [usage, setUsage] = useState<GeminiUsage | null>(null);
  const [failed, setFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [compactOpen, setCompactOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await workerRequest<GeminiUsage>(workerUrl, '/api/gemini/usage', { method: 'GET' }, 4000);
      if (!next.tokens || !next.bySource || !next.billing) throw new Error('jawaban tidak dikenal');
      if (next.ok === false) throw new Error(next.error || 'catatan tidak terbaca');
      setUsage(next);
      setCheckedAt(next.checkedAt || new Date().toISOString());
      writeCachedUsage(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [workerUrl]);

  useEffect(() => {
    let active = true;
    const tick = () => {
      if (!active) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void load();
    };
    tick();
    const timer = window.setInterval(tick, 10_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    const onUsage = () => tick();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener(USAGE_REFRESH_EVENT, onUsage);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener(USAGE_REFRESH_EVENT, onUsage);
    };
  }, [load]);

  useBackLayer(compact && compactOpen, () => setCompactOpen(false));
  useBackLayer(open && (!compact || compactOpen), () => setOpen(false));

  const changeStatus = (status: GeminiBillingStatus) => {
    if (!requestConfirm || !usage) return;
    const label = STATUS_OPTS.find((row) => row.id === status)?.label || status;
    requestConfirm({
      title: `Ubah status API Gemini menjadi ${label}?`,
      message: `Status saat ini: ${billingStatusLabel(usage.billing?.status)}. Perubahan ini hanya mencatat keputusan pemilik. Aplikasi tidak menebak status dari respons generate Gemini.`,
      confirmLabel: `Ya, ${label}`,
      onConfirm: async () => {
        const next = await workerRequest<GeminiUsage>(
          workerUrl,
          '/api/gemini/billing',
          { method: 'PUT', body: JSON.stringify({ status }) },
          4000,
        );
        setUsage(next);
        writeCachedUsage(next);
      },
    });
  };

  const status = usage?.billing?.status;
  const billed = usage ? actualCostIdr(usage) : 0;
  const estimate = usage ? usage.estimateCostIdr ?? usage.costIdr : 0;

  if (compact) {
    return (
      <div
        className="w-full min-w-0 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-1"
        data-testid={testId}
      >
        <button
          type="button"
          onClick={() => setCompactOpen((v) => !v)}
          aria-expanded={compactOpen}
          data-testid={`${testId}-compact-toggle`}
          className="flex w-full min-w-0 items-center justify-between gap-2 text-left"
        >
          <span className="truncate text-[11px] font-semibold text-[#14532D]">
            {!usage
              ? failed
                ? 'Token Gemini tidak dapat diperbarui'
                : 'Memuat token Gemini...'
              : `Token terpakai ${formatCount(usage.tokens.total)} · ${usage.billing?.label || billingStatusLabel(status)}`}
          </span>
          <span className="shrink-0 text-[10px] font-semibold text-[#166534]">{compactOpen ? 'Tutup' : 'Detail'}</span>
        </button>
        {compactOpen && usage && (
          <div className="mt-1 space-y-0.5" data-testid={`${testId}-compact-detail`}>
            <p className="break-words text-[11px] leading-snug text-[#166534]">
              Biaya {formatIdr(billed)}
              {status === 'gratis' ? ' · sebenarnya' : ''}
              {` · hari ini ${formatCount(usage.today.tokens.total)} token`}
            </p>
            <p className="break-words text-[11px] leading-snug text-[#166534]">
              {failed
                ? 'Data tidak dapat diperbarui'
                : checkedAt
                  ? `Diperbarui ${formatSince(checkedAt)}`
                  : 'Pencatatan sudah dimulai'}
            </p>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              data-testid={`${testId}-detail-toggle`}
              className="text-[11px] font-semibold text-[#166534] underline"
            >
              {open ? 'Sembunyikan rincian' : 'Info detail'}
            </button>
            {open && (
              <div className="mt-1 space-y-1" data-testid={`${testId}-detail`}>
                <p className="break-words text-[11px] leading-snug text-[#166534]">
                  Token input {formatCount(usage.tokens.prompt)} · output {formatCount(usage.tokens.candidates + usage.tokens.thoughts)}
                </p>
                {usage.bySource.map((row) => (
                  <p key={row.source} className="break-words text-[11px] leading-snug text-[#166534]">
                    {row.label}: {formatCount(row.tokens.total)} token
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="w-full min-w-0 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2"
      data-testid={testId}
    >
      {!usage ? (
        <p className="break-words text-xs leading-snug text-[#166534]">
          {failed
            ? 'Data pemakaian token tidak dapat diperbarui.'
            : 'Memuat pemakaian token Gemini...'}
        </p>
      ) : (
        <>
          <p className="break-words text-xs font-semibold leading-snug text-[#14532D]">
            Token terpakai {formatCount(usage.tokens.total)}
          </p>
          <p className="mt-0.5 break-words text-xs leading-snug text-[#14532D]">
            Biaya {formatIdr(billed)}
            {status === 'gratis' ? ' · sebenarnya' : status === 'berbayar' ? ' · perkiraan dari tarif tersimpan' : ''}
          </p>
          <p className="mt-0.5 break-words text-xs font-semibold leading-snug text-[#14532D]">
            {usage.billing?.label || billingStatusLabel(status)}
          </p>
          {status === 'gratis' && (
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[#166534]">
              Perkiraan setara tarif berbayar {costUnknown(usage) ? 'harga belum diketahui' : formatIdr(estimate)} · hanya perkiraan
            </p>
          )}
          {status === 'belum' && (
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[#166534]">
              Perkiraan setara tarif berbayar {costUnknown(usage) ? 'harga belum diketahui' : formatIdr(estimate)} · hanya perkiraan
            </p>
          )}
          <p className="mt-0.5 break-words text-[11px] leading-snug text-[#166534]">
            {failed
              ? 'Data tidak dapat diperbarui'
              : checkedAt
                ? `Diperbarui ${formatSince(checkedAt)}`
                : 'Pencatatan sudah dimulai, belum ada panggilan tercatat'}
            {` · hari ini ${formatCount(usage.today.tokens.total)} token`}
          </p>
          {(usage.lastUsageAt || usage.updatedAt) && (
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[#166534]">
              Pemakaian terakhir {formatSince(usage.lastUsageAt || usage.updatedAt || '')}
            </p>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            data-testid={`${testId}-detail-toggle`}
            className="mt-1 text-[11px] font-semibold text-[#166534] underline"
          >
            {open ? 'Sembunyikan rincian' : 'Info detail'}
          </button>
          {open && (
            <div className="mt-1 space-y-1" data-testid={`${testId}-detail`}>
              <p className="break-words text-[11px] leading-snug text-[#166534]">
                Token input {formatCount(usage.tokens.prompt)} · output {formatCount(usage.tokens.candidates + usage.tokens.thoughts)}
                {usage.tokens.cached ? ` · cache ${formatCount(usage.tokens.cached)}` : ''}
                {usage.tokens.thoughts ? ` · thinking ${formatCount(usage.tokens.thoughts)}` : ''}
              </p>
              <p className="break-words text-[11px] leading-snug text-[#166534]">
                Hari ini {formatCount(usage.today.tokens.total)} token · total {formatCount(usage.tokens.total)} token
              </p>
              {(usage.byModel || []).map((row) => (
                <p key={row.model} className="break-words text-[11px] leading-snug text-[#166534]">
                  Model {row.model}
                  {row.pricedAs && row.pricedAs !== row.model ? ` (tarif ${row.pricedAs})` : ''}: {formatCount(row.tokens.total)} token
                </p>
              ))}
              {usage.bySource.map((row) => (
                <p key={row.source} className="break-words text-[11px] leading-snug text-[#166534]">
                  {row.label}: {formatCount(row.tokens.total)} token
                  {row.calls > 0 ? ` · input ${formatCount(row.tokens.prompt)} · output ${formatCount(row.tokens.candidates + row.tokens.thoughts)}` : ''}
                </p>
              ))}
              {(usage.pricing.rates || []).map((row) => (
                <p key={row.model} className="break-words text-[11px] leading-snug text-[#166534]">
                  Tarif {row.model}: input ${row.input} · output ${row.output} · cache ${row.cached} per 1 juta token
                </p>
              ))}
              <p className="break-words text-[11px] leading-snug text-[#166534]">
                gemini-3.5-flash memakai tarif gemini-3.6-flash yang tersimpan, karena halaman tarif resmi tidak memuat gemini-3.5-flash.
              </p>
              <p className="break-words text-[11px] leading-snug text-[#166534]">
                Tarif dicek {usage.pricing.checked ? formatSince(usage.pricing.checked) : 'belum'}
                {usage.pricing.fetchedAt ? ` · disegarkan ${formatSince(usage.pricing.fetchedAt)}` : ''}
              </p>
              <p className="break-words text-[11px] leading-snug text-[#166534]">
                Status terakhir diverifikasi {usage.billing?.verifiedAt ? formatSince(usage.billing.verifiedAt) : 'belum'}
                {usage.billing?.verifiedNote ? ` · ${usage.billing.verifiedNote}` : ''}
              </p>
              {(usage.pricing.changes || []).length > 0 && (
                <div className="space-y-1">
                  <p className="break-words text-[11px] font-semibold leading-snug text-[#14532D]">Perubahan tarif</p>
                  {(usage.pricing.changes || []).slice(-8).map((row, i) => (
                    <p key={`${row.at}-${row.model}-${row.field}-${i}`} className="break-words text-[11px] leading-snug text-[#166534]">
                      {formatSince(row.at)} · {row.model} · {row.field} {row.old} → {row.new}
                    </p>
                  ))}
                </div>
              )}
              <p className="break-words text-[11px] leading-snug text-[#166534]">{usage.pricing.note}</p>
              {requestConfirm && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {STATUS_OPTS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`${testId}-status-${opt.id}`}
                      onClick={() => changeStatus(opt.id)}
                      className="rounded-full border border-[#BBF7D0] bg-white px-2 py-1 text-[11px] font-semibold text-[#14532D]"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
