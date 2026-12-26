import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Snapshot MCP dibaca saat runtime, jadi harus ikut dibundel ke fungsi /api/mcp.
  outputFileTracingIncludes: { '/api/mcp': ['./src/lib/mcp-snapshot.json'] },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
