'use client';

import React, { useMemo, useState } from 'react';
import { Download, Info } from 'lucide-react';
import type { AppDataState } from '@/lib/types';
import { computeReportsFromState, formatRupiah } from '@/lib/mock-data';

interface ReportsModuleProps {
  state: AppDataState;
}

type ReportTab =
  | 'general'
  | 'performa_agen'
  | 'analisa_ai'
  | 'sla_csat'
  | 'responder_csat'
  | 'pipelead'
  | 'broadcast'
  | 'pesan_otomatis'
  | 'topik_obrolan'
  | 'chatbot_builder';

const REPORT_MENUS: Array<{ key: ReportTab; label: string }> = [
  { key: 'general', label: 'General' },
  { key: 'performa_agen', label: 'Performa Agen' },
  { key: 'analisa_ai', label: 'Analisa AI' },
  { key: 'sla_csat', label: 'SLA & CSAT' },
  { key: 'responder_csat', label: 'Responder CSAT' },
  { key: 'pipelead', label: 'Pipelead' },
  { key: 'broadcast', label: 'Broadcast' },
  { key: 'pesan_otomatis', label: 'Pesan Otomatis' },
  { key: 'topik_obrolan', label: 'Topik Obrolan' },
  { key: 'chatbot_builder', label: 'Chatbot Builder' },
];

export function ReportsModule({ state }: ReportsModuleProps) {
  const [activeMenu, setActiveMenu] = useState<ReportTab>('general');
  const [channelFilter, setChannelFilter] = useState<string>('');
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'all'>('all');

  const filteredState = useMemo<AppDataState>(() => {
    if (!channelFilter) return state;
    return {
      ...state,
      conversations: state.conversations.filter((c) => c.channelId === channelFilter),
    };
  }, [state, channelFilter]);

  const report = useMemo(() => computeReportsFromState(filteredState), [filteredState]);

  const activeTitle = REPORT_MENUS.find((m) => m.key === activeMenu)?.label || 'General';

  // Deterministic 7-point series for SVG chart in Rincian Percakapan
  const chartPoints = useMemo(() => {
    const baseConv = Math.max(2, report.kpi.totalConversations);
    const baseIn = Math.max(4, report.kpi.incomingMessages);
    const baseOut = Math.max(4, report.kpi.outgoingMessages);
    const labels = ['19 Des', '20 Des', '21 Des', '22 Des', '23 Des', '24 Des', '25 Des'];
    const multipliers = [0.55, 0.72, 0.64, 0.88, 0.78, 0.92, 1.0];
    return labels.map((label, i) => ({
      label,
      percakapan: Math.round(baseConv * multipliers[i]),
      baru: Math.max(1, Math.round(baseConv * 0.55 * multipliers[i])),
      masuk: Math.round(baseIn * multipliers[i]),
      keluar: Math.round(baseOut * multipliers[i]),
    }));
  }, [report.kpi.totalConversations, report.kpi.incomingMessages, report.kpi.outgoingMessages]);

  const maxY = Math.max(
    10,
    ...chartPoints.flatMap((p) => [p.percakapan, p.baru, p.masuk, p.keluar])
  );

  function buildPolyline(vals: number[]) {
    return vals
      .map((v, idx) => {
        const x = 40 + (idx * 520) / Math.max(1, vals.length - 1);
        const y = 175 - (v / maxY) * 145;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  function handleExportSummaryCsv() {
    const lines = [
      'Metrik,Nilai',
      `Total Percakapan,${report.kpi.totalConversations}`,
      `Pesan Masuk,${report.kpi.incomingMessages}`,
      `Pesan Keluar,${report.kpi.outgoingMessages}`,
      `Rata-rata Respon (detik),${report.kpi.avgResponseSeconds}`,
      `Tiket Selesai,${report.kpi.resolvedTickets}`,
      `Konversi Pipelead (%),${report.kpi.pipelineConversionRate}`,
      `Total Won Deal,${report.kpi.wonDealValue}`,
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urus-chat-laporan-${activeMenu}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-full w-full max-w-full flex-col md:flex-row bg-[#F3F4F6]">
      {/* SUB-SIDEBAR 10 MENU PERSIS LAPORAN SOCIALCHAT (09-reports.png) */}
      <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-white">
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-xs font-bold text-[#16A34A]">Laporan</h2>
        </div>
        <nav
          className="flex md:flex-col gap-1 overflow-x-auto px-3 pb-3 md:pb-6 no-scrollbar"
          aria-label="Menu Laporan"
        >
          {REPORT_MENUS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setActiveMenu(m.key)}
              className={`shrink-0 rounded-lg px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${
                activeMenu === m.key
                  ? 'bg-[#F3F4F6] font-bold text-[#111827]'
                  : 'font-medium text-[#374151] hover:bg-[#F9FAFB]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* MAIN REPORT CONTENT */}
      <div className="min-w-0 flex-1 bg-white p-4 sm:p-6 space-y-5">
        {/* Heading + Filters */}
        <div className="space-y-3">
          <h1 className="text-lg sm:text-xl font-bold text-[#111827]">{activeTitle}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              aria-label="Filter Channel Laporan"
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#374151]"
            >
              <option value="">Semua Channel</option>
              {state.channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as typeof period)}
              aria-label="Filter Periode Laporan"
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#374151]"
            >
              <option value="today">Hari ini</option>
              <option value="7d">7 Hari Terakhir</option>
              <option value="30d">30 Hari Terakhir</option>
              <option value="all">Semua Periode</option>
            </select>
          </div>
        </div>

        {/* 1. GENERAL (PERSIS 09-reports.png: BOX SUMMARY 7 KARTU 4+3 & RINCIAN PERCAKAPAN SVG) */}
        {activeMenu === 'general' && (
          <div className="space-y-5">
            {/* SUMMARY BOX */}
            <div className="rounded-2xl bg-[#F9FAFB] border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#111827]">Summary</h2>
                <button
                  type="button"
                  onClick={handleExportSummaryCsv}
                  title="Unduh CSV Summary"
                  className="rounded p-1 text-[#6B7280] hover:bg-white hover:text-[#111827]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Row 1: 4 cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    label: 'Total Percakapan',
                    val: report.kpi.totalConversations,
                    unit: 'percakapan',
                    delta: '+12%',
                  },
                  {
                    label: 'Total Percakapan Baru',
                    val: Math.max(1, Math.round(report.kpi.totalConversations * 0.6)),
                    unit: 'Percakapan baru',
                    delta: '+8%',
                  },
                  {
                    label: 'Pesan Masuk',
                    val: report.kpi.incomingMessages,
                    unit: 'pesan',
                    delta: '+15%',
                  },
                  {
                    label: 'Pesan Keluar',
                    val: report.kpi.outgoingMessages,
                    unit: 'pesan',
                    delta: '+18%',
                  },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#374151]">
                      <span>{c.label}</span>
                      <Info className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold text-[#111827]">{c.val}</span>
                      <span className="text-xs text-[#6B7280]">{c.unit}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 font-semibold text-[#15803D]">
                        {c.delta}
                      </span>
                      <span className="text-[#6B7280]">VS kemarin</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Row 2: 3 cards (4+3 persis SocialChat) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  {
                    label: 'Rata rata respon',
                    val: report.kpi.avgResponseSeconds,
                    unit: 'detik',
                    delta: '-5%',
                  },
                  {
                    label: 'Rata rata menunggu',
                    val: Math.max(18, Math.round(report.kpi.avgResponseSeconds * 0.45)),
                    unit: 'detik',
                    delta: '-3%',
                  },
                  {
                    label: 'Rata rata selesai',
                    val: Math.max(180, report.kpi.avgResponseSeconds * 4),
                    unit: 'detik',
                    delta: '+4%',
                  },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#374151]">
                      <span>{c.label}</span>
                      <Info className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold text-[#111827]">{c.val}</span>
                      <span className="text-xs text-[#6B7280]">{c.unit}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 font-semibold text-[#374151]">
                        {c.delta}
                      </span>
                      <span className="text-[#6B7280]">VS kemarin</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* RINCIAN PERCAKAPAN + SVG CHART */}
            <div className="rounded-2xl bg-[#F9FAFB] border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#111827]">Rincian Percakapan</h2>
                <button
                  type="button"
                  onClick={handleExportSummaryCsv}
                  title="Unduh Rincian Percakapan"
                  className="rounded p-1 text-[#6B7280] hover:bg-white hover:text-[#111827]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#374151]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#9333EA]" /> Percakapan
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Percakapan Baru
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#EAB308]" /> Pesan Masuk
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" /> Pesan Keluar
                  </span>
                </div>

                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox="0 0 600 210"
                    className="h-56 w-full min-w-[460px]"
                    role="img"
                    aria-label="Grafik Rincian Percakapan Urus Chat"
                  >
                    {[0, 0.25, 0.5, 0.75, 1].map((r) => {
                      const y = 175 - r * 145;
                      return (
                        <g key={r}>
                          <line x1="40" y1={y} x2="565" y2={y} stroke="#E5E7EB" strokeDasharray="3 3" />
                          <text x="8" y={y + 4} fontSize="10" fill="#9CA3AF">
                            {Math.round(maxY * r)}
                          </text>
                        </g>
                      );
                    })}

                    <polyline
                      fill="none"
                      stroke="#9333EA"
                      strokeWidth="2.5"
                      points={buildPolyline(chartPoints.map((p) => p.percakapan))}
                    />
                    <polyline
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="2.5"
                      points={buildPolyline(chartPoints.map((p) => p.baru))}
                    />
                    <polyline
                      fill="none"
                      stroke="#EAB308"
                      strokeWidth="2.5"
                      points={buildPolyline(chartPoints.map((p) => p.masuk))}
                    />
                    <polyline
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="2.5"
                      points={buildPolyline(chartPoints.map((p) => p.keluar))}
                    />

                    {chartPoints.map((p, idx) => {
                      const x = 40 + (idx * 520) / Math.max(1, chartPoints.length - 1);
                      return (
                        <text key={p.label} x={x} y="198" textAnchor="middle" fontSize="10" fill="#6B7280">
                          {p.label}
                        </text>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. PERFORMA AGEN */}
        {activeMenu === 'performa_agen' && (
          <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Agen</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Ditangani</th>
                    <th className="px-4 py-3 font-semibold">Selesai</th>
                    <th className="px-4 py-3 font-semibold">Rata-rata Respon</th>
                    <th className="px-4 py-3 font-semibold">Nilai Closing (Won)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {report.agentPerformance.map((ag) => (
                    <tr key={ag.agentId} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3 font-bold text-[#111827]">{ag.agentName}</td>
                      <td className="px-4 py-3 text-[#6B7280]">{ag.role}</td>
                      <td className="px-4 py-3 font-semibold">{ag.assigned}</td>
                      <td className="px-4 py-3 font-semibold text-[#16A34A]">{ag.resolved}</td>
                      <td className="px-4 py-3">{ag.avgResponseSeconds} detik</td>
                      <td className="px-4 py-3 font-bold text-[#16A34A]">{formatRupiah(ag.wonValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. ANALISA AI */}
        {activeMenu === 'analisa_ai' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { title: 'Balasan Dibantu Urus AI', value: '68%', sub: 'Dari seluruh percakapan aktif' },
              { title: 'Akurasi Saran Balasan', value: '94.2%', sub: 'Langsung dikirim agen tanpa revisi besar' },
              { title: 'Penghematan Waktu CS', value: '4.6 jam/hari', sub: 'Rata-rata seluruh tim agen' },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5 space-y-1.5">
                <div className="text-xs font-semibold text-[#6B7280]">{item.title}</div>
                <div className="text-2xl font-extrabold text-[#16A34A]">{item.value}</div>
                <div className="text-xs text-[#6B7280]">{item.sub}</div>
              </div>
            ))}
          </div>
        )}

        {/* 4 & 5. SLA & CSAT / RESPONDER CSAT */}
        {(activeMenu === 'sla_csat' || activeMenu === 'responder_csat') && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <div className="text-xs text-[#6B7280]">Kepatuhan SLA Respon (&lt; 3 mnt)</div>
                <div className="mt-1 text-2xl font-extrabold text-[#16A34A]">96.4%</div>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <div className="text-xs text-[#6B7280]">Skor CSAT Rata-rata</div>
                <div className="mt-1 text-2xl font-extrabold text-[#111827]">4.85 / 5.0</div>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <div className="text-xs text-[#6B7280]">Total Responden Survei</div>
                <div className="mt-1 text-2xl font-extrabold text-[#111827]">128 pelanggan</div>
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Pelanggan</th>
                      <th className="px-4 py-3 font-semibold">Rating</th>
                      <th className="px-4 py-3 font-semibold">Komentar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {state.contacts.slice(0, 4).map((c, idx) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-semibold text-[#111827]">{c.name}</td>
                        <td className="px-4 py-3 font-bold text-[#16A34A]">{idx === 3 ? '★★★★☆ (4)' : '★★★★★ (5)'}</td>
                        <td className="px-4 py-3 text-[#4B5563]">
                          {idx === 3 ? 'Respon baik, pengiriman tepat waktu.' : 'Pelayanan CS sangat cepat dan ramah!'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 6. PIPELEAD */}
        {activeMenu === 'pipelead' && (
          <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Pipelead</th>
                    <th className="px-4 py-3 font-semibold">Total Lead</th>
                    <th className="px-4 py-3 font-semibold">Open</th>
                    <th className="px-4 py-3 font-semibold">Won</th>
                    <th className="px-4 py-3 font-semibold">Lost</th>
                    <th className="px-4 py-3 font-semibold">Nilai Total</th>
                    <th className="px-4 py-3 font-semibold">Nilai Won</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {report.pipelineBreakdown.map((p) => (
                    <tr key={p.pipelineId}>
                      <td className="px-4 py-3 font-bold text-[#111827]">{p.pipelineName}</td>
                      <td className="px-4 py-3 font-semibold">{p.total}</td>
                      <td className="px-4 py-3 text-blue-600 font-semibold">{p.open}</td>
                      <td className="px-4 py-3 text-[#16A34A] font-semibold">{p.won}</td>
                      <td className="px-4 py-3 text-red-600 font-semibold">{p.lost}</td>
                      <td className="px-4 py-3">{formatRupiah(p.totalValue)}</td>
                      <td className="px-4 py-3 font-bold text-[#16A34A]">{formatRupiah(p.wonValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. BROADCAST */}
        {activeMenu === 'broadcast' && (
          <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Kampanye</th>
                    <th className="px-4 py-3 font-semibold">Target</th>
                    <th className="px-4 py-3 font-semibold">Terkirim</th>
                    <th className="px-4 py-3 font-semibold">Diterima</th>
                    <th className="px-4 py-3 font-semibold">Dibaca</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {state.campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-bold text-[#111827]">{c.title}</td>
                      <td className="px-4 py-3">{c.stats.totalTarget}</td>
                      <td className="px-4 py-3">{c.stats.sentCount}</td>
                      <td className="px-4 py-3">{c.stats.deliveredCount}</td>
                      <td className="px-4 py-3 font-semibold text-[#16A34A]">{c.stats.readCount}</td>
                      <td className="px-4 py-3 uppercase font-bold text-[10px]">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 8. PESAN OTOMATIS */}
        {activeMenu === 'pesan_otomatis' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {state.chatAutomations.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111827]">{a.name}</span>
                  <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                    {a.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <div className="text-xs text-[#6B7280]">
                  Kata kunci: {a.keywords.join(', ') || '-'} · {a.messages.length} pesan terkonfigurasi
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 9. TOPIK OBROLAN */}
        {activeMenu === 'topik_obrolan' && (
          <div className="space-y-3">
            {[
              { name: 'Informasi Harga & Katalog', count: 42, pct: 37 },
              { name: 'Status Pesanan & Pengiriman', count: 31, pct: 27 },
              { name: 'Permintaan Invoice & Pembayaran', count: 19, pct: 17 },
              { name: 'Kemitraan Reseller & B2B', count: 14, pct: 12 },
              { name: 'Komplain & Penggantian Produk', count: 7, pct: 7 },
            ].map((t) => (
              <div key={t.name} className="rounded-xl border border-[#E5E7EB] bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#111827]">{t.name}</span>
                  <span className="font-semibold text-[#16A34A]">{t.count} percakapan ({t.pct}%)</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
                  <div className="h-full rounded-full bg-[#16A34A]" style={{ width: `${t.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 10. CHATBOT BUILDER */}
        {activeMenu === 'chatbot_builder' && (
          <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Flow Chatbot</th>
                    <th className="px-4 py-3 font-semibold">Jumlah Trigger</th>
                    <th className="px-4 py-3 font-semibold">Jumlah Aksi</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {state.chatbots.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-bold text-[#111827]">{b.name}</td>
                      <td className="px-4 py-3">{b.triggers.length}</td>
                      <td className="px-4 py-3">{b.actions.length}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            b.isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F3F4F6] text-[#6B7280]'
                          }`}
                        >
                          {b.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
