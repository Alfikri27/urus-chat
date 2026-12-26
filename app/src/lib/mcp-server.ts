import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Server MCP privat read-only (transport Streamable HTTP tanpa sesi, semua balasan application/json).
 * Pola mengikuti urus-token: GET = discovery ringan, POST = JSON-RPC dengan Bearer wajib.
 * File ini generik; data per aplikasi ada di mcp-data.ts.
 */
export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const LATEST = PROTOCOL_VERSIONS[0];
const MAX_BODY = 64 * 1024;
const MAX_BATCH = 20;

export type Row = Record<string, unknown>;
export type ToolArgs = Record<string, unknown>;

export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run: (args: ToolArgs) => Promise<unknown>;
}

export interface McpServerDef {
  name: string;
  version: string;
  tools: McpToolDef[];
}

export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
export const EMPTY_INPUT = { type: 'object', properties: {}, additionalProperties: false };
export const LIST_INPUT = {
  type: 'object',
  properties: {
    limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Jumlah baris (bawaan 20, maksimum 100).' },
    offset: { type: 'integer', minimum: 0, description: 'Lewati sejumlah baris pertama.' },
  },
  additionalProperties: false,
};

/** Ambil limit/offset yang aman dari argumen tool. */
export function paging(args: ToolArgs, fallback = 20): { limit: number; offset: number } {
  const int = (v: unknown, d: number, min: number, max: number) => {
    const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : d;
  };
  return { limit: int(args.limit, fallback, 1, 100), offset: int(args.offset, 0, 0, 1_000_000) };
}

/** Bandingkan digest supaya panjang masukan tidak bocor lewat waktu. */
export function safeEqual(a: string, b: string): boolean {
  const da = createHash('sha256').update(a).digest();
  const db = createHash('sha256').update(b).digest();
  return timingSafeEqual(da, db);
}

/** Token kosong/tidak diatur = semua permintaan ditolak. */
export function isAuthorized(req: Request, token: string | undefined): boolean {
  const expected = token?.trim();
  if (!expected) return false;
  const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1]?.trim();
  return !!bearer && safeEqual(bearer, expected);
}

type Id = string | number | null;
type Reply = { jsonrpc: '2.0'; id: Id } & ({ result: unknown } | { error: { code: number; message: string } });

const fail = (id: Id, code: number, message: string): Reply => ({ jsonrpc: '2.0', id, error: { code, message } });
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function send(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  const headers = { 'cache-control': 'no-store', ...extra };
  return body === null ? new Response(null, { status, headers }) : Response.json(body, { status, headers });
}

/** GET /api/mcp: hanya nama server, versi, dan nama tool. Tanpa data privat dan tanpa secret. */
export function discovery(def: McpServerDef, req: Request): Response {
  if (req.headers.get('accept')?.includes('text/event-stream')) return send(null, 405, { allow: 'POST' });
  return send({
    name: def.name,
    version: def.version,
    transport: 'streamable-http',
    protocol: 'mcp',
    protocolVersion: LATEST,
    auth: 'bearer',
    tools: def.tools.map((t) => t.name),
  });
}

async function callTool(id: Id, params: unknown, def: McpServerDef): Promise<Reply> {
  const name = isObject(params) ? params.name : undefined;
  const args = isObject(params) ? params.arguments : undefined;
  if (typeof name !== 'string' || (args !== undefined && !isObject(args))) {
    return fail(id, -32602, 'Parameter tools/call tidak valid.');
  }
  const tool = def.tools.find((t) => t.name === name);
  if (!tool) return fail(id, -32602, 'Tool tidak dikenal.');
  try {
    const value = await tool.run((args ?? {}) as ToolArgs);
    return {
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value },
    };
  } catch (e) {
    // Pesan mentah (driver DB, URL internal) tidak dikirim ke klien.
    console.error(`Tool MCP ${def.name} gagal:`, e instanceof Error ? e.name : 'error');
    return {
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: 'Data tidak bisa diambil. Coba lagi.' }], isError: true },
    };
  }
}

/** null = tidak perlu dibalas (notifikasi atau balasan dari klien). */
async function dispatch(message: unknown, def: McpServerDef): Promise<Reply | null> {
  if (!isObject(message) || message.jsonrpc !== '2.0') return fail(null, -32600, 'Invalid Request');
  const { id, method, params } = message;
  if (method === undefined && ('result' in message || 'error' in message)) return null;
  const validId = typeof id === 'string' || typeof id === 'number';
  if (typeof method !== 'string' || (id !== undefined && !validId)) {
    return fail(validId ? (id as Id) : null, -32600, 'Invalid Request');
  }
  if (!validId) return null;
  const rid = id as Id;
  if (params !== undefined && (typeof params !== 'object' || params === null)) {
    return fail(rid, -32602, 'Invalid params');
  }
  const ok = (result: unknown): Reply => ({ jsonrpc: '2.0', id: rid, result });
  switch (method) {
    case 'initialize': {
      const wanted = isObject(params) ? params.protocolVersion : undefined;
      if (typeof wanted !== 'string') return fail(rid, -32602, 'protocolVersion wajib diisi.');
      return ok({
        protocolVersion: PROTOCOL_VERSIONS.includes(wanted) ? wanted : LATEST,
        capabilities: { tools: {} },
        serverInfo: { name: def.name, version: def.version },
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({
        tools: def.tools.map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: READ_ONLY,
        })),
      });
    case 'tools/call':
      return callTool(rid, params, def);
    default:
      return fail(rid, -32601, 'Method not found');
  }
}

/** POST /api/mcp: Bearer wajib (timing-safe), lalu initialize / tools/list / tools/call. */
export async function handleMcpPost(req: Request, def: McpServerDef, token: string | undefined): Promise<Response> {
  try {
    if (!isAuthorized(req, token)) {
      return send(fail(null, -32001, 'Unauthorized'), 401, { 'www-authenticate': 'Bearer' });
    }
    const version = req.headers.get('mcp-protocol-version');
    if (version && !PROTOCOL_VERSIONS.includes(version)) {
      return send(fail(null, -32600, 'Versi protokol MCP tidak didukung.'), 400);
    }
    const raw = await req.text();
    if (raw.length > MAX_BODY) return send(fail(null, -32600, 'Request terlalu besar.'), 413);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return send(fail(null, -32700, 'Parse error'), 400);
    }
    if (Array.isArray(body)) {
      if (!body.length || body.length > MAX_BATCH) return send(fail(null, -32600, 'Invalid Request'), 400);
      const replies: Reply[] = [];
      for (const message of body) {
        const reply = await dispatch(message, def);
        if (reply) replies.push(reply);
      }
      return replies.length ? send(replies) : send(null, 202);
    }
    const reply = await dispatch(body, def);
    if (!reply) return send(null, 202);
    return send(reply, 'error' in reply && reply.error.code === -32600 ? 400 : 200);
  } catch (e) {
    console.error(`Kesalahan MCP ${def.name}:`, e instanceof Error ? e.name : 'error');
    return send(fail(null, -32603, 'Internal error'), 500);
  }
}

/* Pembantu konversi nilai baris DB ke JSON aman. */
export const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const str = (v: unknown): string | null => (v === null || v === undefined || v === '' ? null : String(v));
export const bool = (v: unknown): boolean => v === true || v === 't' || v === 1 || v === '1' || v === 'true';
export const iso = (v: unknown): string | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : d.toISOString();
};
/** Tanggal DATE dari pg bisa berupa string 'YYYY-MM-DD' atau Date. */
export const day = (v: unknown): string | null => {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
};
