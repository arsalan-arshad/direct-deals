import type { NextConfig } from 'next';

import { appSecurityHeaders } from './src/server/security-headers';

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Let proxy.ts see raw paths like `//evil.example` / `/%2F%2F…` and return a
  // terminal styled 404. Paired with patches/next@16.5.0.patch so resolve-routes
  // does not 308-collapse `//` before Proxy when this flag is on.
  skipProxyUrlNormalize: true,
  // Playwright and local tooling often use 127.0.0.1 while `next dev` binds localhost.
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // App-wide security headers (Phase 10) + demo/mockup privacy (docs/DEMO_PAGES.md).
  // Demo X-Robots-Tag / Cache-Control also set in proxy.ts; next.config reinforces
  // Cache-Control which the framework may otherwise trim.
  async headers() {
    const security = appSecurityHeaders();
    return [
      {
        source: '/:path*',
        headers: security,
      },
      {
        source: '/demo/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
          {
            key: 'Cache-Control',
            value: 'private, no-store',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
