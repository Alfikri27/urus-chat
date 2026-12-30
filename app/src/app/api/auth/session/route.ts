import { hasValidSessionCookie } from '@/lib/session-core.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function GET(req: Request) {
  return Response.json(
    { authenticated: hasValidSessionCookie(req.headers.get('cookie')) },
    { headers: { 'cache-control': 'no-store' } }
  );
}
