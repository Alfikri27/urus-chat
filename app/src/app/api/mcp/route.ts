import { discovery, handleMcpPost } from '@/lib/mcp-server';
import { createMcpServer, loadLiveWorkerSnapshot } from '@/lib/mcp-data';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

const server = createMcpServer(loadLiveWorkerSnapshot);

export function GET(req: Request) {
  return discovery(server, req);
}

export function POST(req: Request) {
  return handleMcpPost(req, server, process.env.URUS_CHAT_MCP_TOKEN);
}
