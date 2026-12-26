import { discovery, handleMcpPost } from '@/lib/mcp-server';
import { createMcpServer, readSnapshotFile } from '@/lib/mcp-data';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const server = createMcpServer(readSnapshotFile);

export function GET(req: Request) {
  return discovery(server, req);
}

export function POST(req: Request) {
  return handleMcpPost(req, server, process.env.URUS_CHAT_MCP_TOKEN);
}
