/** Batas percobaan login gagal per IP, disimpan di memori proses web. */
export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 5000;

const failures = new Map<string, number[]>();

function recent(ip: string, now: number): number[] {
  const list = (failures.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  if (list.length) failures.set(ip, list);
  else failures.delete(ip);
  return list;
}

/** Detik sampai boleh mencoba lagi; 0 bila belum terblokir. */
export function retryAfter(ip: string, now = Date.now()): number {
  const list = recent(ip, now);
  return list.length < MAX_FAILURES ? 0 : Math.ceil((list[0] + WINDOW_MS - now) / 1000);
}

export function recordFailure(ip: string, now = Date.now()): void {
  const list = recent(ip, now);
  if (!failures.has(ip) && failures.size >= MAX_KEYS) failures.delete(failures.keys().next().value as string);
  failures.set(ip, [...list, now]);
}

export function clearFailures(ip: string): void {
  failures.delete(ip);
}

/** Caddy menimpa X-Forwarded-For dari klien luar, jadi entri terakhir adalah IP asli. */
export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'local';
}
