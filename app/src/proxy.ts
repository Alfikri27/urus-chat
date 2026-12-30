import { NextResponse, type NextRequest } from 'next/server';
import { gate } from '@/lib/auth-gate';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session-core.mjs';

export function proxy(request: NextRequest) {
  const authenticated = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  const decision = gate(request.nextUrl.pathname, authenticated);
  if (decision === 'pass') return NextResponse.next();
  if (decision === 'unauthorized') {
    return NextResponse.json(
      { error: 'Tidak berwenang. Silakan login.' },
      { status: 401, headers: { 'cache-control': 'no-store' } }
    );
  }
  // Next mengubahnya jadi Location relatif bila host-nya sama, jadi aman di belakang Caddy.
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
