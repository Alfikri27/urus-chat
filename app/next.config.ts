import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // MCP membaca worker secara langsung saat runtime.
  async rewrites() {
    // Proxy same-origin ke worker Urus Chat di VPS Biznet Gio (Caddy :80 path /uc-worker -> 127.0.0.1:3894).
    return [
      { source: '/uc-worker/:path*', destination: 'http://103.103.20.184/uc-worker/:path*' },
    ];
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
