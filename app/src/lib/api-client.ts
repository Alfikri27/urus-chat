import type { AppDataState } from './types';

export const LOCAL_WORKER_URL = 'http://127.0.0.1:3894';
/** Di produksi, worker VPS diakses lewat proxy same-origin Vercel -> Caddy VPS -> worker 3894. */
export const PRODUCTION_WORKER_PATH = '/uc-worker';
const WORKER_URL_KEY = 'urus_chat_worker_url';

function isLoopbackHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

export function getDefaultWorkerUrl(): string {
  if (typeof window === 'undefined') return LOCAL_WORKER_URL;
  // Lokal: pakai hostname yang sama dengan halaman supaya cookie sesi ikut terkirim.
  if (isLoopbackHost(window.location.hostname)) return `http://${window.location.hostname}:3894`;
  return window.location.origin + PRODUCTION_WORKER_PATH;
}

export const DEFAULT_WORKER_URL = LOCAL_WORKER_URL;

function isLoopbackUrl(url: string): boolean {
  try {
    return isLoopbackHost(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function getSavedWorkerUrl(): string {
  if (typeof window === 'undefined') return LOCAL_WORKER_URL;
  const fallback = getDefaultWorkerUrl();
  const saved = window.localStorage.getItem(WORKER_URL_KEY);
  if (!saved) return fallback;
  // Halaman produksi tidak boleh memakai worker loopback (tidak terjangkau dari HP bro).
  if (!isLoopbackHost(window.location.hostname) && isLoopbackUrl(saved)) return fallback;
  if (isLoopbackHost(window.location.hostname) && isLoopbackUrl(saved)) {
    const url = new URL(saved);
    url.hostname = window.location.hostname;
    return url.toString().replace(/\/+$/, '');
  }
  return saved;
}

export function setSavedWorkerUrl(url: string): string {
  const normalized = (url || getDefaultWorkerUrl()).trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(WORKER_URL_KEY, normalized);
  }
  return normalized;
}

let checkingSession = false;

/** Worker membalas 401: pindah ke /login hanya bila sesi web memang sudah habis (mencegah putaran). */
async function handleUnauthorized(): Promise<void> {
  if (typeof window === 'undefined' || checkingSession) return;
  checkingSession = true;
  try {
    const res = await fetch('/api/auth/session', { cache: 'no-store' });
    const body = await res.json();
    if (body?.authenticated === false) window.location.replace('/login');
  } catch {
    // jaringan terputus: coba lagi pada polling berikutnya
  } finally {
    checkingSession = false;
  }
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
    const res = await fetch(baseUrl.replace(/\/+$/, '') + path, {
      ...init,
      cache: 'no-store',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        ...(init.headers || {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      if (res.status === 401) void handleUnauthorized();
      let msg = 'HTTP ' + res.status;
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
    const data = await workerRequest<AppDataState>(baseUrl, '/api/bootstrap', { method: 'GET' }, 6000);
    if (data && Array.isArray(data.conversations)) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}
