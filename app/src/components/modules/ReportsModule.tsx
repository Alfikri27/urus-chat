'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  MessageCircle,
  Send,
  TrendingUp,
} from 'lucide-react';
import type { AppDataState } from '@/lib/types';
import {
  channelBadgeMeta,
  computeReportsFromState,
  formatRupiah,
} from '@/lib/mock-data';

interface ReportsModuleProps {
  state: AppDataState;
}

export function ReportsModule({ state }: ReportsModuleProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const report = useMemo(
    () => computeReportsFromState(state, dateFrom || undefined, dateTo || undefined),
    [state, dateFrom, dateTo]
  );

  return (
    <div className="min-h-full w-full max-w-full overflow-x-hidden p-4 sm:p-6 space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-bold text-cocoa-900">Laporan Aktivitas & Analitik</h1>
          <p className="text-xs sm:text-sm text-cocoa-600">
            Ringkasan performa omnichannel, waktu respons agen, konversi pipeline, dan insight template WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-cream-200 bg-white px-3 py-2">
          <span className="text-xs font-semibold text-cocoa-700">Periode:</span>
          <input
            type="date"
            aria-label="Periode mulai"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-cream-200 bg-cream-50 px-2 py-1 text-xs"
          />
          <span className="text-xs text-cocoa-600">s/d</span>
          <input
            type="date"
            aria-label="Periode selesai"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-cream-200 bg-cream-50 px-2 py-1 text-xs"
          />
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="text-xs font-semibold text-caramel-600 hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Kartu KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-cream-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Total Percakapan</span>
            <MessageCircle className="h-4 w-4 text-caramel-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-cocoa-900">
            {report.kpi.totalConversations}
          </div>
        </div>

        <div className="rounded-2xl border border-cream-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Pesan Masuk / Keluar</span>
            <Send className="h-4 w-4 text-caramel-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-cocoa-900">
            {report.kpi.incomingMessages} <span className="text-sm text-cocoa-600">/</span>{' '}
            {report.kpi.outgoingMessages}
          </div>
        </div>

        <div className="rounded-2xl border border-cream-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Rata-rata Respons</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-cocoa-900">
            {report.kpi.avgResponseSeconds} dtk
          </div>
        </div>

        <div className="rounded-2xl border border-cream-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Tiket Selesai</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {report.kpi.resolvedTickets}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-cocoa-800 p-4 text-cream-50">
          <div className="flex items-center justify-between text-xs text-cream-200">
            <span>Konversi Pipeline</span>
            <TrendingUp className="h-4 w-4 text-gold-400" />
          </div>
          <div className="mt-2 text-2xl font-bold">{report.kpi.pipelineConversionRate}%</div>
          <div className="text-[11px] text-cream-200 truncate">
            Won: {formatRupiah(report.kpi.wonDealValue)}
          </div>
        </div>
      </div>

      {/* Performa per Saluran & Performa per Agen */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-cream-200 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-caramel-600" />
            <h2 className="text-sm font-bold text-cocoa-900">Performa per Saluran</h2>
          </div>
          <div className="space-y-2.5">
            {report.channelPerformance.map((ch) => {
              const badge = channelBadgeMeta(ch.channelType);
              const pct = report.kpi.totalConversations
                ? Math.round((ch.conversations / report.kpi.totalConversations) * 100)
                : 0;
              return (
                <div
                  key={ch.channelId}
                  className="rounded-xl border border-cream-100 bg-cream-50/70 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.bg} ${badge.text}`}>
                        {badge.short}
                      </span>
                      <span className="font-semibold text-cocoa-900 truncate">{ch.channelName}</span>
                    </div>
                    <span className="shrink-0 font-semibold text-cocoa-800">
                      {ch.conversations} chat · {ch.messages} pesan
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-cream-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-caramel-500"
                      style={{ width: `${Math.max(pct, ch.conversations > 0 ? 10 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-cream-200 bg-white p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-bold text-cocoa-900">Performa per Agen</h2>
          <div className="space-y-2.5">
            {report.agentPerformance.map((ag) => (
              <div
                key={ag.agentId}
                className="rounded-xl border border-cream-100 bg-cream-50/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-cocoa-900">{ag.agentName}</div>
                  <div className="text-[11px] text-cocoa-600">{ag.role}</div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-right">
                  <div>
                    <div className="text-[10px] text-cocoa-600">Ditangani / Selesai</div>
                    <div className="font-bold text-cocoa-900">
                      {ag.assigned} / {ag.resolved}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-cocoa-600">Respons</div>
                    <div className="font-bold text-amber-700">{ag.avgResponseSeconds} dtk</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-cocoa-600">Deal Won</div>
                    <div className="font-bold text-emerald-700">{formatRupiah(ag.wonValue)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Laporan Pipeline & Insight Template WA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-cream-200 bg-white p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-bold text-cocoa-900">Laporan Pipeline (Open / Won / Lost)</h2>
          <div className="space-y-3">
            {report.pipelineBreakdown.map((p) => (
              <div
                key={p.pipelineId}
                className="rounded-xl border border-cream-200 bg-cream-50/70 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-cocoa-900">{p.pipelineName}</span>
                  <span className="text-xs font-bold text-cocoa-800">
                    Total: {formatRupiah(p.totalValue)}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-white p-2 border border-cream-100">
                    <div className="text-[10px] text-cocoa-600">Lead</div>
                    <div className="font-bold text-cocoa-900">{p.total}</div>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-2">
                    <div className="text-[10px] text-amber-800">Open</div>
                    <div className="font-bold text-amber-800">{p.open}</div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2">
                    <div className="text-[10px] text-emerald-800">Won</div>
                    <div className="font-bold text-emerald-800">{p.won}</div>
                  </div>
                  <div className="rounded-lg bg-red-50 p-2">
                    <div className="text-[10px] text-red-800">Lost</div>
                    <div className="font-bold text-red-800">{p.lost}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-cream-200 bg-white p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-bold text-cocoa-900">Insight Template WhatsApp API</h2>
          <div className="space-y-2.5">
            {report.waTemplateInsights.map((tpl) => {
              const readRate = tpl.insights.delivered
                ? Math.round((tpl.insights.read / tpl.insights.delivered) * 100)
                : 0;
              return (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-cream-200 bg-cream-50/70 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-cocoa-900 truncate">{tpl.name}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        tpl.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : tpl.status === 'PENDING'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {tpl.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                    <div className="rounded-lg bg-white p-1.5 border border-cream-100">
                      <div className="text-[10px] text-cocoa-600">Sent</div>
                      <div className="font-bold">{tpl.insights.sent}</div>
                    </div>
                    <div className="rounded-lg bg-white p-1.5 border border-cream-100">
                      <div className="text-[10px] text-cocoa-600">Delivered</div>
                      <div className="font-bold">{tpl.insights.delivered}</div>
                    </div>
                    <div className="rounded-lg bg-white p-1.5 border border-cream-100">
                      <div className="text-[10px] text-cocoa-600">Read ({readRate}%)</div>
                      <div className="font-bold text-emerald-700">{tpl.insights.read}</div>
                    </div>
                    <div className="rounded-lg bg-white p-1.5 border border-cream-100">
                      <div className="text-[10px] text-cocoa-600">Clicked</div>
                      <div className="font-bold text-caramel-600">{tpl.insights.clicked}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
