import { discovery, handleMcpPost, isAuthorized } from '@/lib/mcp-server';
import { createMcpServer, loadLiveWorkerSnapshot } from '@/lib/mcp-data';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

const server = createMcpServer(loadLiveWorkerSnapshot);

export function GET(req: Request) {
  if (!isAuthorized(req, process.env.URUS_CHAT_MCP_TOKEN)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { 'www-authenticate': 'Bearer', 'cache-control': 'no-store' } });
  }
  return discovery(server, req);
}

export function POST(req: Request) {
  return handleMcpPost(req, server, process.env.URUS_CHAT_MCP_TOKEN);
}
