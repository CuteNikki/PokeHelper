import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  // Its badge covers the bottom of the sidebar
  devIndicators: false,
  // The bot's lockfile in the folder above makes Next take that one for the project
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  // Read while the site runs
  outputFileTracingIncludes: { '/*': ['./docs/*.md', './legal/*.md'] },
  headers: () =>
    Promise.resolve([
      {
        source: '/(.*)',
        headers: [
          // Nobody can put the dashboard in a page of their own and have someone click in it unknowingly
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ]),
};

export default nextConfig;
