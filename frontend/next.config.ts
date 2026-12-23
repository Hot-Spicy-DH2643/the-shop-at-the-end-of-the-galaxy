import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Poll for file changes when developing in Docker (e.g. on Windows hosts)
  ...(process.env.WATCHPACK_POLLING === 'true' && {
    watchOptions: { pollIntervalMs: 1000 },
  }),
};

export default nextConfig;
