'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  TrendingUp,
  Trophy,
  XCircle,
  Briefcase,
} from 'lucide-react';
import type { AppDataState, ConfirmRequest, LeadStatus } from '@/lib/types';
import { channelBadgeMeta, computePipelineKpi, formatRupiah } from '@/lib/mock-data';

interface PipelineModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onCreatePipeline: (payload: { name: string; description: string; stages: string[] }) => Promise<void>;
  onCreateLead: (payload: {
    pipelineId: string;
    stageId: string;
    contactId: string;
    title: string;
    value: number;
    assignedAgentId: string | null;
    notes: string;
  }) => Promise<void>;
  onUpdateLead: (
    leadId: string,
    patch: { stageId?: string; status?: LeadStatus }
  ) => Promise<void>;
  onDeleteLead: (leadId: string) => Promise<void>;
}

export function PipelineModule({
  state,
  onConfirm,
  onCreatePipeline,
  onCreateLead,
  onUpdateLead,
  onDeleteLead,
}: PipelineModuleProps) {
  const [selectedPipelineId, setSelectedPipelineId] = useState(state.pipelines[0]?.id || '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [showNewPipeline, setShowNewPipeline] = useState(false);
  const [pipeName, setPipeName] = useState('');
  const [pipeDesc, setPipeDesc] = useState('');
  const [pipeStages, setPipeStages] = useState('Prospek Baru, Kualifikasi, Penawaran, Negosiasi, Closing');

  const [showNewLead, setShowNewLead] = useState(false);
  const [leadTitle, setLeadTitle] = useState('');
  const [leadContactId, setLeadContactId] = useState(state.contacts[0]?.id || '');
  const [leadStageId, setLeadStageId] = useState('');
  const [leadValue, setLeadValue] = useState('2500000');
  const [leadAgentId, setLeadAgentId] = useState(state.agents[0]?.id || '');
  const [leadNotes, setLeadNotes] = useState('');

  const activePipeline =
    state.pipelines.find((p) => p.id === selectedPipelineId) || state.pipelines[0] || null;

  const kpi = useMemo(
    () => computePipelineKpi(state.leads, activePipeline?.id || '', dateFrom, dateTo),
    [state.leads, activePipeline?.id, dateFrom, dateTo]
  );

  function handleSubmitPipeline(e: React.FormEvent) {
    e.preventDefault();
    if (!pipeName.trim()) return;
    const stages = pipeStages
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onConfirm({
      title: 'Buat Pipeline Baru',
      message: `Buat pipeline "${pipeName.trim()}" dengan ${stages.length || 4} stage?`,
      confirmLabel: 'Buat Pipeline',
      onConfirm: async () => {
        await onCreatePipeline({
          name: pipeName.trim(),
          description: pipeDesc.trim(),
          stages: stages.length ? stages : ['Prospek Baru', 'Kualifikasi', 'Penawaran', 'Closing'],
        });
        setPipeName('');
        setPipeDesc('');
        setShowNewPipeline(false);
      },
    });
  }

  function handleSubmitLead(e: React.FormEvent) {
    e.preventDefault();
    if (!activePipeline || !leadTitle.trim()) return;
    const targetStageId = leadStageId || activePipeline.stages[0]?.id || '';
    const numericVal = Math.max(0, Number(leadValue) || 0);
    onConfirm({
      title: 'Tambah Lead ke Pipeline',
      message: `Tambahkan lead "${leadTitle.trim()}" senilai ${formatRupiah(numericVal)} ke ${activePipeline.name}?`,
      confirmLabel: 'Tambah Lead',
      onConfirm: async () => {
        await onCreateLead({
          pipelineId: activePipeline.id,
          stageId: targetStageId,
          contactId: leadContactId || state.contacts[0]?.id || '',
          title: leadTitle.trim(),
          value: numericVal,
          assignedAgentId: leadAgentId || null,
          notes: leadNotes.trim(),
        });
        setLeadTitle('');
        setLeadNotes('');
        setShowNewLead(false);
      },
    });
  }

  return (
    <div className="min-h-full w-full max-w-full overflow-x-hidden p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-bold text-cocoa-900">Pipeline Penjualan CRM</h1>
          <p className="text-xs sm:text-sm text-cocoa-600">
            Pantau setiap prospek, geser stage Kanban, dan ukur nilai deal secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih Pipeline"
            value={activePipeline?.id || ''}
            onChange={(e) => setSelectedPipelineId(e.target.value)}
            className="rounded-xl border border-cream-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-cocoa-900 focus:border-caramel-500 focus:outline-none"
          >
            {state.pipelines.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewPipeline((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-cream-100 px-3 py-2 text-xs sm:text-sm font-semibold text-cocoa-800 hover:bg-cream-200"
          >
            <Plus className="h-4 w-4" />
            Pipeline Baru
          </button>

          <button
            type="button"
            onClick={() => {
              setLeadStageId(activePipeline?.stages[0]?.id || '');
              setShowNewLead((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cocoa-800 px-3.5 py-2 text-xs sm:text-sm font-semibold text-cream-50 hover:bg-cocoa-900"
          >
            <Plus className="h-4 w-4" />
            Tambah Lead
          </button>
        </div>
      </div>

      {/* Filter Rentang Tanggal & Ringkasan KPI */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-cream-200 bg-white p-3">
        <span className="text-xs font-semibold text-cocoa-700">Rentang Tanggal:</span>
        <input
          type="date"
          aria-label="Tanggal mulai"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-lg border border-cream-200 bg-cream-50 px-2.5 py-1.5 text-xs text-cocoa-900"
        />
        <span className="text-xs text-cocoa-600">s/d</span>
        <input
          type="date"
          aria-label="Tanggal selesai"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="rounded-lg border border-cream-200 bg-cream-50 px-2.5 py-1.5 text-xs text-cocoa-900"
        />
        {(dateFrom || dateTo) && (
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
            }}
            className="text-xs font-medium text-caramel-600 hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-cream-200 bg-white p-3.5">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Total Lead</span>
            <Briefcase className="h-4 w-4 text-caramel-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-cocoa-900">{kpi.total}</div>
        </div>
        <div className="rounded-2xl border border-cream-200 bg-white p-3.5">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Open</span>
            <TrendingUp className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700">{kpi.open}</div>
        </div>
        <div className="rounded-2xl border border-cream-200 bg-white p-3.5">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Won (Menang)</span>
            <Trophy className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700">{kpi.won}</div>
        </div>
        <div className="rounded-2xl border border-cream-200 bg-white p-3.5">
          <div className="flex items-center justify-between text-xs text-cocoa-600">
            <span>Lost (Kalah)</span>
            <XCircle className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-red-700">{kpi.lost}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-sand-300 bg-cocoa-800 p-3.5 text-cream-50">
          <div className="text-xs text-cream-200">Estimasi Nilai Deal</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold truncate">
            {formatRupiah(kpi.estimatedValue)}
          </div>
        </div>
      </div>

      {/* Form Buat Pipeline Baru */}
      {showNewPipeline && (
        <form
          onSubmit={handleSubmitPipeline}
          className="rounded-2xl border border-sand-300 bg-white p-4 space-y-3 shadow-sm"
        >
          <div className="font-bold text-sm text-cocoa-900">Buat Pipeline Baru</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              required
              value={pipeName}
              onChange={(e) => setPipeName(e.target.value)}
              placeholder="Nama Pipeline (misal: Penjualan Korporat 2027)"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
            <input
              value={pipeDesc}
              onChange={(e) => setPipeDesc(e.target.value)}
              placeholder="Deskripsi singkat"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-cocoa-700 mb-1">
              Daftar Stage (pisahkan dengan koma)
            </label>
            <input
              value={pipeStages}
              onChange={(e) => setPipeStages(e.target.value)}
              className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewPipeline(false)}
              className="rounded-xl border border-cream-200 px-3.5 py-2 text-xs font-medium text-cocoa-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              Simpan Pipeline
            </button>
          </div>
        </form>
      )}

      {/* Form Tambah Lead */}
      {showNewLead && activePipeline && (
        <form
          onSubmit={handleSubmitLead}
          className="rounded-2xl border border-sand-300 bg-white p-4 space-y-3 shadow-sm"
        >
          <div className="font-bold text-sm text-cocoa-900">
            Tambah Lead Baru ke {activePipeline.name}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              value={leadTitle}
              onChange={(e) => setLeadTitle(e.target.value)}
              placeholder="Judul Deal / Prospek"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
            <select
              value={leadContactId}
              onChange={(e) => setLeadContactId(e.target.value)}
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            >
              {state.contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
            <select
              value={leadStageId || activePipeline.stages[0]?.id || ''}
              onChange={(e) => setLeadStageId(e.target.value)}
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            >
              {activePipeline.stages.map((st) => (
                <option key={st.id} value={st.id}>
                  Stage: {st.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              value={leadValue}
              onChange={(e) => setLeadValue(e.target.value)}
              placeholder="Nilai Deal (Rp)"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
            <select
              value={leadAgentId}
              onChange={(e) => setLeadAgentId(e.target.value)}
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            >
              {state.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  Agen: {a.name}
                </option>
              ))}
            </select>
            <input
              value={leadNotes}
              onChange={(e) => setLeadNotes(e.target.value)}
              placeholder="Catatan singkat deal"
              className="rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewLead(false)}
              className="rounded-xl border border-cream-200 px-3.5 py-2 text-xs font-medium text-cocoa-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cocoa-800 px-4 py-2 text-xs font-semibold text-white hover:bg-cocoa-900"
            >
              Simpan Lead
            </button>
          </div>
        </form>
      )}

      {/* Papan Kanban terkungkung dalam container overflow-x-auto */}
      {activePipeline && (
        <div className="w-full max-w-full overflow-x-auto pb-3">
          <div className="inline-flex min-w-full gap-3.5 align-top">
            {activePipeline.stages.map((stage, stageIndex) => {
              const stageLeads = kpi.filteredLeads.filter((l) => l.stageId === stage.id);
              const stageSum = stageLeads.reduce((acc, l) => acc + l.value, 0);

              return (
                <div
                  key={stage.id}
                  className="w-[275px] sm:w-[295px] shrink-0 rounded-2xl border border-cream-200 bg-cream-100/70 flex flex-col"
                >
                  <div
                    className="rounded-t-2xl px-3.5 py-3 text-cream-50"
                    style={{ backgroundColor: stage.color }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs sm:text-sm font-bold truncate">{stage.name}</h2>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                        {stageLeads.length}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-cream-100/90">
                      {formatRupiah(stageSum)}
                    </div>
                  </div>

                  <div className="p-2.5 space-y-2.5 flex-1">
                    {stageLeads.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-sand-300 bg-cream-50/70 p-4 text-center text-[11px] text-cocoa-600">
                        Belum ada lead di stage ini
                      </div>
                    ) : (
                      stageLeads.map((lead) => {
                        const contact = state.contacts.find((c) => c.id === lead.contactId);
                        const agent = state.agents.find((a) => a.id === lead.assignedAgentId);
                        const ch = contact ? channelBadgeMeta(contact.channelType) : null;
                        const prevStage = activePipeline.stages[stageIndex - 1];
                        const nextStage = activePipeline.stages[stageIndex + 1];

                        return (
                          <div
                            key={lead.id}
                            className="rounded-xl border border-cream-200 bg-white p-3 shadow-xs space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold text-cocoa-900 leading-snug">
                                {lead.title}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onConfirm({
                                    title: 'Hapus Lead Pipeline',
                                    message: `Hapus lead "${lead.title}" dari ${activePipeline.name}?`,
                                    confirmLabel: 'Hapus Lead',
                                    variant: 'danger',
                                    onConfirm: () => onDeleteLead(lead.id),
                                  })
                                }
                                className="rounded p-1 text-cocoa-600 hover:bg-red-50 hover:text-red-700"
                                aria-label="Hapus lead"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-1 text-[11px]">
                              <span className="truncate font-medium text-cocoa-700">
                                {contact?.name || 'Kontak'}
                              </span>
                              {ch && (
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${ch.bg} ${ch.text}`}
                                >
                                  {ch.short}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold text-cocoa-800">
                                {formatRupiah(lead.value)}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  lead.status === 'won'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : lead.status === 'lost'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {lead.status}
                              </span>
                            </div>

                            <div className="text-[11px] text-cocoa-600">
                              Agen: <strong className="text-cocoa-800">{agent?.name || '-'}</strong>
                            </div>

                            {/* Pindah Stage */}
                            <div className="flex items-center gap-1 pt-1 border-t border-cream-100">
                              <button
                                type="button"
                                disabled={!prevStage}
                                onClick={() =>
                                  prevStage && void onUpdateLead(lead.id, { stageId: prevStage.id })
                                }
                                className="rounded-lg border border-cream-200 p-1 text-cocoa-700 hover:bg-cream-100 disabled:opacity-30"
                                title="Geser ke stage sebelumnya"
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </button>
                              <select
                                aria-label="Pilih stage lead"
                                value={lead.stageId}
                                onChange={(e) =>
                                  void onUpdateLead(lead.id, { stageId: e.target.value })
                                }
                                className="min-w-0 flex-1 rounded-lg border border-cream-200 bg-cream-50 px-1.5 py-1 text-[11px] text-cocoa-800"
                              >
                                {activePipeline.stages.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!nextStage}
                                onClick={() =>
                                  nextStage && void onUpdateLead(lead.id, { stageId: nextStage.id })
                                }
                                className="rounded-lg border border-cream-200 p-1 text-cocoa-700 hover:bg-cream-100 disabled:opacity-30"
                                title="Geser ke stage berikutnya"
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {/* Set Status Open/Won/Lost */}
                            <div className="grid grid-cols-3 gap-1">
                              {(['open', 'won', 'lost'] as LeadStatus[]).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => void onUpdateLead(lead.id, { status: st })}
                                  className={`rounded-lg py-1 text-[10px] font-semibold transition-colors ${
                                    lead.status === st
                                      ? st === 'won'
                                        ? 'bg-emerald-700 text-white'
                                        : st === 'lost'
                                        ? 'bg-red-700 text-white'
                                        : 'bg-cocoa-800 text-white'
                                      : 'bg-cream-100 text-cocoa-700 hover:bg-cream-200'
                                  }`}
                                >
                                  {st === 'won' ? 'Won' : st === 'lost' ? 'Lost' : 'Open'}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
