export interface UsageSum {
  calls: number;
  tokens: { prompt: number; cached: number; candidates: number; thoughts: number; total: number };
  costUsd: number;
  costIdr: number;
  unknownPriceCalls: number;
  estimateCostUsd?: number;
  estimateCostIdr?: number;
}

export type GeminiBillingStatus = 'gratis' | 'berbayar' | 'belum';

export interface GeminiUsage extends UsageSum {
  ok: boolean;
  error?: string;
  startedAt: string | null;
  updatedAt: string | null;
  lastUsageAt?: string | null;
  checkedAt?: string | null;
  today: UsageSum;
  bySource: Array<UsageSum & { source: 'saran-inbox' | 'chatbot' | 'preview'; label: string }>;
  byModel?: Array<UsageSum & { model: string; pricedAs: string }>;
  billing: {
    status: GeminiBillingStatus;
    label: string;
    verifiedAt: string | null;
    verifiedNote: string;
    actualCostIdr: number;
    actualCostUsd: number;
  };
  pricing: {
    usdIdr: number;
    checked: string;
    fetchedAt?: string | null;
    lastError?: string | null;
    source?: string;
    rates?: Array<{ model: string; pricedAs: string; input: number; output: number; cached: number }>;
    changes?: Array<{ at: string; model: string; field: string; old: number; new: number }>;
    aliases?: Record<string, string>;
    note: string;
  };
  remainingCredit: null;
  estimateCostUsd: number;
  estimateCostIdr: number;
}

const number = (value: number, digits: number) =>
  new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

export function formatIdr(value: number): string {
  if (!(value > 0)) return 'Rp0';
  if (value < 0.01) return '< Rp0,01';
  return `Rp${number(value, value < 100 ? 2 : 0)}`;
}

export const costUnknown = (sum: UsageSum) => sum.calls > 0 && sum.unknownPriceCalls === sum.calls;

export const formatCount = (value: number) => number(value, 0);

export function formatSince(iso: string): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find((p) => p.type === type)?.value || '';
  return `${part('day')} ${part('month')} ${part('hour')}:${part('minute')} WIB`;
}

export function billingStatusLabel(status: GeminiBillingStatus | string | undefined): string {
  if (status === 'gratis') return 'API Gemini: gratis';
  if (status === 'berbayar') return 'API Gemini: berbayar';
  return 'API Gemini: belum diverifikasi';
}

export function actualCostIdr(usage: GeminiUsage): number {
  if (usage.billing?.status === 'gratis') return 0;
  return usage.costIdr;
}

export const USAGE_REFRESH_EVENT = 'urus-chat-gemini-usage';
export const USAGE_CACHE_KEY = 'urus_chat_gemini_usage';

export function notifyGeminiUsageChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(USAGE_REFRESH_EVENT));
}

export function readCachedUsage(): GeminiUsage | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USAGE_CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as GeminiUsage;
    if (!data?.tokens || !data?.billing) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeCachedUsage(usage: GeminiUsage) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USAGE_CACHE_KEY, JSON.stringify(usage));
  } catch {
    // kuota penuh tidak boleh menggagalkan tampilan
  }
}
