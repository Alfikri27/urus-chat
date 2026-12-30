import { sessionCookie } from '@/lib/session-cookie';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function POST(req: Request) {
  return Response.json(
    { ok: true },
    { headers: { 'cache-control': 'no-store', 'set-cookie': sessionCookie(req, '', 0) } }
  );
}
