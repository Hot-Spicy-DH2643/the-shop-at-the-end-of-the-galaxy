import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Vercel Services do not serve /_next/image, so use the original files
  images: { unoptimized: true },
  // Poll for file changes when developing in Docker (e.g. on Windows hosts)
  ...(process.env.WATCHPACK_POLLING === 'true' && {
    watchOptions: { pollIntervalMs: 1000 },
  }),
};

export default nextConfig;
