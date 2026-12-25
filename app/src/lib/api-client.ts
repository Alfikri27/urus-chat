import type { AppDataState } from './types';

export const DEFAULT_WORKER_URL = 'http://127.0.0.1:3894';
const WORKER_URL_KEY = 'urus_chat_worker_url';

export function getSavedWorkerUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_WORKER_URL;
  return window.localStorage.getItem(WORKER_URL_KEY) || DEFAULT_WORKER_URL;
}

export function setSavedWorkerUrl(url: string): string {
  const normalized = (url || DEFAULT_WORKER_URL).trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(WORKER_URL_KEY, normalized);
  }
  return normalized;
}

export async function workerRequest<T>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  timeoutMs = 3500
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        if (body?.error) msg = body.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function tryBootstrapFromWorker(baseUrl: string): Promise<AppDataState | null> {
  try {
    const data = await workerRequest<AppDataState>(baseUrl, '/api/bootstrap', { method: 'GET' }, 2500);
    if (data && Array.isArray(data.conversations)) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}
