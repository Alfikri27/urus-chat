/** Keputusan akses untuk proxy.ts, dipisah supaya bisa diuji. */
const PUBLIC_PATHS = new Set([
  '/login',
  '/manifest.json',
  '/favicon.svg',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/logo-urus-chat.svg',
  '/api/mcp', // punya autentikasi Bearer sendiri
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/session',
]);

export type GateDecision = 'pass' | 'unauthorized' | 'login';

export function gate(pathname: string, authenticated: boolean): GateDecision {
  // /uc-worker diperiksa oleh worker sendiri.
  if (PUBLIC_PATHS.has(pathname) || pathname.startsWith('/uc-worker/') || authenticated) return 'pass';
  return pathname === '/api' || pathname.startsWith('/api/') ? 'unauthorized' : 'login';
}
