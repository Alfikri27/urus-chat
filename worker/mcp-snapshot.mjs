/**
 * Buat snapshot TERSAMAR untuk endpoint MCP.
 * Worker VPS berdiri sendiri di /opt/urus-chat-worker, jadi masking diimpor dari folder worker.
 * Hanya kolom yang disebut di bawah yang ditulis; kredensial, QR, isi chat, dan catatan tidak disalin.
 */
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { maskEmail, maskName, maskPhone, scrub } from './mcp-mask.mjs';
import { toE164 } from './wa-history.mjs';

const SOURCE_URL = 'http://127.0.0.1:3894/api/bootstrap';
const OUTPUT = fileURLToPath(new URL('../app/src/lib/mcp-snapshot.json', import.meta.url));

const COUNTED = [
  'agents', 'labels', 'channels', 'waSessions', 'contacts', 'conversations', 'pipelines', 'leads',
  'campaigns', 'chatAutomations', 'chatbots', 'quickReplies', 'waTemplates', 'interactiveMessages',
];

const list = (v) => (Array.isArray(v) ? v : []);
const text = (v) => (v === null || v === undefined ? null : scrub(v));
const number = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, number(row?.[k])]));

/** 'known' | 'hidden' (WhatsApp hanya memberi LID) | 'unavailable'. */
export function phoneStatus(contact) {
  if (toE164(contact?.phone)) return 'known';
  return contact?.lid || String(contact?.phone || '').endsWith('@lid') ? 'hidden' : 'unavailable';
}

/** revealPhones hanya untuk MCP privat; berkas snapshot yang ditulis ke disk selalu tersamar. */
export function buildSnapshot(state, now = new Date(), { revealPhones = false } = {}) {
  const contactNames = new Map(list(state.contacts).map((c) => [c.id, c.name]));
  const reports = state.reports ?? {};
  return {
    source: 'worker-cpu-box',
    generatedAt: now.toISOString(),
    counts: Object.fromEntries(COUNTED.map((key) => [key, list(state[key]).length])),
    conversations: list(state.conversations).map((c) => ({
      id: text(c.id),
      channelType: text(c.channelType),
      status: text(c.status),
      unreadCount: number(c.unreadCount),
      lastMessageAt: text(c.lastMessageAt),
      messageCount: list(c.messages).length,
      contactName: maskName(scrub(contactNames.get(c.contactId))),
    })),
    contacts: list(state.contacts).map((c) => ({
      id: text(c.id),
      name: text(c.name),
      phone: revealPhones ? toE164(c.phone) : maskPhone(toE164(c.phone)),
      phoneStatus: phoneStatus(c),
      email: maskEmail(c.email),
      channelType: text(c.channelType),
      labelIds: list(c.labelIds).map(text),
      lastActiveAt: text(c.lastActiveAt),
    })),
    channels: list(state.channels).map((c) => ({
      id: text(c.id),
      type: text(c.type),
      name: text(c.name),
      status: text(c.status),
      identifier: text(c.identifier),
    })),
    waSessions: list(state.waSessions).map((s) => ({
      id: text(s.id),
      name: text(s.name),
      status: text(s.status),
      phone: maskPhone(s.phone),
    })),
    pipelines: list(state.pipelines).map((p) => ({
      id: text(p.id),
      name: text(p.name),
      stages: list(p.stages).map((s) => ({ id: text(s.id), name: text(s.name) })),
    })),
    leads: list(state.leads).map((l) => ({
      id: text(l.id),
      pipelineId: text(l.pipelineId),
      stageId: text(l.stageId),
      title: text(l.title),
      value: number(l.value),
      status: text(l.status),
      createdAt: text(l.createdAt),
      updatedAt: text(l.updatedAt),
    })),
    campaigns: list(state.campaigns).map((c) => ({
      id: text(c.id),
      name: text(c.title),
      status: text(c.status),
      targetCount: number(c.stats?.totalTarget),
    })),
    reports: {
      kpi: pick(reports.kpi, [
        'totalConversations', 'incomingMessages', 'outgoingMessages', 'avgResponseSeconds',
        'resolvedTickets', 'pipelineConversionRate', 'wonDealValue',
      ]),
      channelPerformance: list(reports.channelPerformance).map((r) => ({
        channelId: text(r.channelId),
        channelName: text(r.channelName),
        ...pick(r, ['conversations', 'resolved', 'messages']),
      })),
      pipelineBreakdown: list(reports.pipelineBreakdown).map((r) => ({
        pipelineId: text(r.pipelineId),
        pipelineName: text(r.pipelineName),
        ...pick(r, ['total', 'open', 'won', 'lost', 'totalValue', 'wonValue']),
      })),
    },
  };
}

async function main() {
  // Impor di sini supaya salinan buildSnapshot di /opt/worker tidak butuh modul auth.
  const { loadAuthEnv } = await import('./auth-env.mjs');
  const { INTERNAL_HEADER, internalSecret } = await import('./session-core.mjs');
  loadAuthEnv();
  const res = await fetch(SOURCE_URL, {
    headers: { [INTERNAL_HEADER]: internalSecret() },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Worker membalas HTTP ${res.status}`);
  const state = await res.json();
  // Jangan menimpa snapshot lama dengan balasan yang bentuknya salah.
  if (!Array.isArray(state?.conversations) || !Array.isArray(state?.contacts)) {
    throw new Error('Balasan worker tidak berisi data aplikasi');
  }
  const snapshot = buildSnapshot(state);
  fs.writeFileSync(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  console.log(`Snapshot MCP ditulis: ${OUTPUT}`);
  console.log(JSON.stringify(snapshot.counts));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Snapshot MCP gagal: ${error.message}`);
    process.exitCode = 1;
  });
}
