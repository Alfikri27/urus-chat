'use client';

import { useBackLayer } from '@/lib/use-back-layer';
import { contactPhone } from '@/lib/phone';
import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { AppDataState, ConfirmRequest, LeadStatus } from '@/lib/types';
import { computePipelineKpi, formatRupiah, getInitials } from '@/lib/mock-data';

interface PipelineModuleProps {
  state: AppDataState;
  onConfirm: (req: ConfirmRequest) => void;
  onCreatePipeline: (payload: { name: string; description: string; stages: string[] }) => Promise<void>;
  onCreateLead: (payload: {
    pipelineId: string;
    stageId: string;
    contactId: string;
    conversationId?: string | null;
    title: string;
    value: number;
    assignedAgentId?: string | null;
    notes?: string;
  }) => Promise<void>;
  onUpdateLead: (leadId: string, patch: { stageId?: string; status?: LeadStatus }) => Promise<void>;
  onDeleteLead: (leadId: string) => Promise<void>;
}

type PeriodKey = 'today' | '7d' | '30d' | 'all';

export function PipelineModule({
  state,
  onConfirm,
  onCreatePipeline,
  onCreateLead,
  onUpdateLead,
  onDeleteLead,
}: PipelineModuleProps) {
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>(
    state.pipelines[0]?.id || ''
  );
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [showAddLead, setShowAddLead] = useState(false);
  const [showCreatePipe, setShowCreatePipe] = useState(false);
  const [showEditStageInfo, setShowEditStageInfo] = useState(false);

  // Add Lead form
  const [leadTitle, setLeadTitle] = useState('');
  const [leadValue, setLeadValue] = useState('1500000');
  const [leadContactId, setLeadContactId] = useState(state.contacts[0]?.id || '');
  const [leadStageId, setLeadStageId] = useState('');
  const [leadAgentId, setLeadAgentId] = useState(state.agents[0]?.id || '');
  const [leadNotes, setLeadNotes] = useState('');

  // Create Pipeline form
  const [pipeName, setPipeName] = useState('');
  const [pipeDesc, setPipeDesc] = useState('');
  useBackLayer(showAddLead, () => setShowAddLead(false));
  useBackLayer(showCreatePipe, () => setShowCreatePipe(false));
  useBackLayer(showEditStageInfo, () => setShowEditStageInfo(false));
  const [pipeStagesText, setPipeStagesText] = useState(
    'Lead Masuk, Follow Up, Penawaran, Negosiasi, Closing'
  );

  const activePipeline =
    state.pipelines.find((p) => p.id === selectedPipelineId) || state.pipelines[0];

  const dateRange = useMemo(() => {
    if (period === 'all') return { from: undefined, to: undefined };
    // Reference deterministic anchor 2026-12-25
    const end = new Date('2026-12-25T23:59:59.000Z');
    const days = period === 'today' ? 1 : period === '7d' ? 7 : 30;
    const start = new Date(end.getTime() - days * 86400000);
    return {
      from: start.toISOString().slice(0, 10),
      to: end.toISOString().slice(0, 10),
    };
  }, [period]);

  const kpi = useMemo(
    () =>
      computePipelineKpi(
        state.leads,
        activePipeline?.id || '',
        dateRange.from,
        dateRange.to
      ),
    [state.leads, activePipeline?.id, dateRange.from, dateRange.to]
  );

  function handleExportCsv() {
    const headers = ['Judul Lead', 'Kontak', 'Stage', 'Nilai (Rp)', 'Status', 'Agen', 'Catatan'];
    const rows = kpi.filteredLeads.map((l) => {
      const ct = state.contacts.find((c) => c.id === l.contactId);
      const stg = activePipeline?.stages.find((s) => s.id === l.stageId);
      const ag = state.agents.find((a) => a.id === l.assignedAgentId);
      return [l.title, ct?.name || '-', stg?.name || '-', String(l.value), l.status, ag?.name || '-', l.notes]
        .map((v) => `"${String(v || '').replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urus-chat-pipelead-${activePipeline?.id || 'default'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleSubmitLead(e: React.FormEvent) {
    e.preventDefault();
    if (!activePipeline || !leadTitle.trim() || !leadContactId) return;
    const stageId = leadStageId || activePipeline.stages[0]?.id || '';
    const numericVal = Math.max(0, Number(leadValue) || 0);
    onConfirm({
      title: 'Tambah Lead ke Pipelead',
      message: `Tambahkan lead "${leadTitle.trim()}" senilai ${formatRupiah(numericVal)} ke "${activePipeline.name}"?`,
      confirmLabel: 'Tambah Lead',
      onConfirm: async () => {
        await onCreateLead({
          pipelineId: activePipeline.id,
          stageId,
          contactId: leadContactId,
          title: leadTitle.trim(),
          value: numericVal,
          assignedAgentId: leadAgentId || null,
          notes: leadNotes.trim(),
        });
        setLeadTitle('');
        setLeadNotes('');
        setShowAddLead(false);
      },
    });
  }

  function handleSubmitPipeline(e: React.FormEvent) {
    e.preventDefault();
    const stages = pipeStagesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!pipeName.trim() || stages.length === 0) return;
    onConfirm({
      title: 'Buat Pipelead Baru',
      message: `Buat Pipelead "${pipeName.trim()}" dengan ${stages.length} tahap (${stages.join(' → ')})?`,
      confirmLabel: 'Buat Pipelead',
      onConfirm: async () => {
        await onCreatePipeline({
          name: pipeName.trim(),
          description: pipeDesc.trim(),
          stages,
        });
        setPipeName('');
        setPipeDesc('');
        setShowCreatePipe(false);
      },
    });
  }

  return (
    <div className="flex min-h-full w-full max-w-full flex-col bg-white overflow-x-hidden">
      {/* TOP TOOLBAR PERSIS PIPELEAD SOCIALCHAT (03-pipeline.png) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 sm:px-6 py-4">
        <button
          type="button"
          onClick={() => {
            setLeadStageId(activePipeline?.stages[0]?.id || '');
            setShowAddLead(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#15803D] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Tambah Lead
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            <span>Export CSV</span>
            <Download className="h-3.5 w-3.5 text-[#6B7280]" />
          </button>

          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            aria-label="Filter Periode Pipelead"
            className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#374151] focus:border-[#16A34A] focus:outline-none"
          >
            <option value="today">Hari ini</option>
            <option value="7d">7 Hari</option>
            <option value="30d">30 Hari</option>
            <option value="all">Semua</option>
          </select>

          <select
            value={activePipeline?.id || ''}
            onChange={(e) => setSelectedPipelineId(e.target.value)}
            aria-label="Pilih Pipelead"
            className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#374151] focus:border-[#16A34A] focus:outline-none"
          >
            {state.pipelines.map((p, idx) => (
              <option key={p.id} value={p.id}>
                {idx === 0 ? `Pipelead default (${p.name})` : p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowEditStageInfo((v) => !v)}
            title="Edit Stage Pipelead"
            aria-label="Edit Stage Pipelead"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]"
          >
            <Pencil className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowCreatePipe(true)}
            title="Pengaturan & Buat Pipelead Baru"
            aria-label="Pengaturan Pipelead"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* COMPACT KPI SUMMARY BAR */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 sm:px-6 py-3">
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
          <div className="text-[10px] font-medium text-[#6B7280]">Total Lead</div>
          <div className="text-base font-bold text-[#111827]">{kpi.total}</div>
        </div>
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
          <div className="text-[10px] font-medium text-[#6B7280]">Open</div>
          <div className="text-base font-bold text-blue-600">{kpi.open}</div>
        </div>
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
          <div className="text-[10px] font-medium text-[#6B7280]">Won</div>
          <div className="text-base font-bold text-[#16A34A]">{kpi.won}</div>
        </div>
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
          <div className="text-[10px] font-medium text-[#6B7280]">Lost</div>
          <div className="text-base font-bold text-red-600">{kpi.lost}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
          <div className="text-[10px] font-medium text-[#6B7280]">Estimasi Nilai</div>
          <div className="truncate text-sm font-bold text-[#111827]">{formatRupiah(kpi.estimatedValue)}</div>
        </div>
      </div>

      {/* OPTIONAL STAGE SUMMARY PANEL */}
      {showEditStageInfo && activePipeline && (
        <div className="border-b border-[#E5E7EB] bg-[#F0FDF4] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#15803D]">Tahapan {activePipeline.name}:</span>
            {activePipeline.stages.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-white px-2.5 py-0.5 font-medium text-[#111827]"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowCreatePipe(true)}
            className="text-xs font-semibold text-[#16A34A] hover:underline"
          >
            + Buat Pipelead Kustom
          </button>
        </div>
      )}

      {/* KANBAN BOARD (RESPONSIVE OVERFLOW-X-AUTO) */}
      <div className="flex-1 overflow-x-auto bg-[#F3F4F6] p-4 sm:p-6">
        {activePipeline ? (
          <div className="flex min-w-max gap-4 pb-2">
            {activePipeline.stages.map((stage) => {
              const stageLeads = kpi.filteredLeads.filter((l) => l.stageId === stage.id);
              const stageTotal = stageLeads.reduce((acc, l) => acc + l.value, 0);
              return (
                <div
                  key={stage.id}
                  className="flex w-[280px] sm:w-[300px] shrink-0 flex-col rounded-xl border border-[#E5E7EB] bg-[#F9FAFB]"
                >
                  {/* Stage Header */}
                  <div className="border-b border-[#E5E7EB] bg-white rounded-t-xl px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: stage.color }}
                        />
                        <h3 className="truncate text-xs font-bold text-[#111827]">{stage.name}</h3>
                      </div>
                      <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-bold text-[#4B5563]">
                        {stageLeads.length}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-[#16A34A]">
                      {formatRupiah(stageTotal)}
                    </div>
                  </div>

                  {/* Lead Cards */}
                  <div className="flex-1 space-y-2.5 p-2.5 max-h-[62vh] overflow-y-auto">
                    {stageLeads.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-white/60 py-8 text-center text-[11px] text-[#9CA3AF]">
                        Belum ada lead di tahap ini
                      </div>
                    ) : (
                      stageLeads.map((lead) => {
                        const contact = state.contacts.find((c) => c.id === lead.contactId);
                        const agent = state.agents.find((a) => a.id === lead.assignedAgentId);
                        return (
                          <div
                            key={lead.id}
                            className="rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-2xs space-y-2.5 hover:border-[#16A34A]/50 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#111827] leading-snug">
                                  {lead.title}
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#6B7280] truncate">
                                  {contact?.name || 'Kontak'} · {contact ? contactPhone(contact).label : '-'}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  lead.status === 'won'
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : lead.status === 'lost'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-blue-50 text-blue-700'
                                }`}
                              >
                                {lead.status}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#16A34A]">{formatRupiah(lead.value)}</span>
                              {agent && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-[#6B7280]">
                                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DCFCE7] text-[9px] font-bold text-[#15803D]">
                                    {getInitials(agent.name)}
                                  </span>
                                  <span className="max-w-[85px] truncate">{agent.name}</span>
                                </span>
                              )}
                            </div>

                            {lead.notes && (
                              <p className="line-clamp-2 text-[11px] text-[#6B7280] bg-[#F9FAFB] rounded-md px-2 py-1">
                                {lead.notes}
                              </p>
                            )}

                            {/* Stage Move + Actions */}
                            <div className="flex items-center gap-1.5 pt-1 border-t border-[#F3F4F6]">
                              <select
                                value={lead.stageId}
                                onChange={(e) => {
                                  const nextStageId = e.target.value;
                                  const nextStage = activePipeline.stages.find((s) => s.id === nextStageId);
                                  onConfirm({
                                    title: 'Pindahkan Tahap Lead',
                                    message: `Pindahkan "${lead.title}" ke tahap "${nextStage?.name || ''}"?`,
                                    confirmLabel: 'Pindahkan',
                                    onConfirm: () => onUpdateLead(lead.id, { stageId: nextStageId }),
                                  });
                                }}
                                aria-label={`Pindah stage ${lead.title}`}
                                className="min-w-0 flex-1 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1 text-[11px] text-[#374151]"
                              >
                                {activePipeline.stages.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.name}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                title="Tandai Won"
                                onClick={() =>
                                  onConfirm({
                                    title: 'Tandai Lead Won',
                                    message: `Tandai lead "${lead.title}" sebagai WON (Berhasil Closing)?`,
                                    confirmLabel: 'Tandai Won',
                                    onConfirm: () => onUpdateLead(lead.id, { status: 'won' }),
                                  })
                                }
                                className="rounded-md bg-[#DCFCE7] p-1.5 text-[#15803D] hover:bg-[#BBF7D0]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Tandai Lost"
                                onClick={() =>
                                  onConfirm({
                                    title: 'Tandai Lead Lost',
                                    message: `Tandai lead "${lead.title}" sebagai LOST?`,
                                    confirmLabel: 'Tandai Lost',
                                    variant: 'danger',
                                    onConfirm: () => onUpdateLead(lead.id, { status: 'lost' }),
                                  })
                                }
                                className="rounded-md bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Hapus Lead"
                                onClick={() =>
                                  onConfirm({
                                    title: 'Hapus Lead',
                                    message: `Hapus lead "${lead.title}" secara permanen dari Pipelead?`,
                                    confirmLabel: 'Hapus',
                                    variant: 'danger',
                                    onConfirm: () => onDeleteLead(lead.id),
                                  })
                                }
                                className="rounded-md bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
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
        ) : (
          <div className="py-16 text-center text-sm text-[#6B7280]">
            Belum ada Pipelead tersedia. Klik ikon pengaturan untuk membuat Pipelead baru.
          </div>
        )}
      </div>

      {/* MODAL TAMBAH LEAD */}
      {showAddLead && activePipeline && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitLead}
            className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">Tambah Lead Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddLead(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Judul Lead</label>
              <input
                required
                value={leadTitle}
                onChange={(e) => setLeadTitle(e.target.value)}
                placeholder="Contoh: Order 30 Box Hampers Korporat"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Kontak</label>
                <select
                  value={leadContactId}
                  onChange={(e) => setLeadContactId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 text-xs"
                >
                  {state.contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Nilai Estimasi (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={leadValue}
                  onChange={(e) => setLeadValue(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Tahap (Stage)</label>
                <select
                  value={leadStageId || activePipeline.stages[0]?.id || ''}
                  onChange={(e) => setLeadStageId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 text-xs"
                >
                  {activePipeline.stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Agen Penanggung Jawab</label>
                <select
                  value={leadAgentId}
                  onChange={(e) => setLeadAgentId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2 text-xs"
                >
                  {state.agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Catatan</label>
              <textarea
                rows={2}
                value={leadNotes}
                onChange={(e) => setLeadNotes(e.target.value)}
                placeholder="Detail kebutuhan pelanggan..."
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddLead(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#374151]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Simpan Lead
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL BUAT PIPELEAD BARU */}
      {showCreatePipe && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitPipeline}
            className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-sm font-bold text-[#111827]">Buat Pipelead Baru</h3>
              <button
                type="button"
                onClick={() => setShowCreatePipe(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Nama Pipelead</label>
              <input
                required
                value={pipeName}
                onChange={(e) => setPipeName(e.target.value)}
                placeholder="Contoh: Penjualan B2B Reseller"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Deskripsi</label>
              <input
                value={pipeDesc}
                onChange={(e) => setPipeDesc(e.target.value)}
                placeholder="Deskripsi singkat funnel"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Daftar Stage (pisahkan dengan koma)
              </label>
              <textarea
                required
                rows={2}
                value={pipeStagesText}
                onChange={(e) => setPipeStagesText(e.target.value)}
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreatePipe(false)}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#374151]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                Buat Pipelead
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
