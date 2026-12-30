import { SESSION_COOKIE } from './session-core.mjs';

export function sessionCookie(req: Request, value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === 'production' || req.headers.get('x-forwarded-proto') === 'https';
  return `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}
