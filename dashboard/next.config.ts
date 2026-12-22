import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Its own small server with just what it needs, for the Docker image
  output: 'standalone',
  reactCompiler: true,
  // Its badge covers the bottom of the sidebar
  devIndicators: false,
  // The bot's lockfile in the folder above makes Next take that one for the project
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  // Read while the site runs
  outputFileTracingIncludes: {
    '/*': ['./docs/**/*', './legal/**/*', './texts/**/*'],
    '/og/**': [
      './node_modules/@twemoji/svg/*.svg',
      './node_modules/@fontsource/{nunito,geist}/files/*-{500,800,900}-normal.woff',
      './public/{mascots,seasons}/*.png',
    ],
    '/emoji/[file]': ['./node_modules/@twemoji/svg/*.svg'],
    '/emoji-data/[locale]/[file]': ['./node_modules/emojibase-data/{en,de}/data.json', './node_modules/emojibase-data/en/shortcodes/iamcal.json'],
  },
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
      // Named by their content, so another picture has another name
      { source: '/discord/:file', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Nearly never change, and each page would ask whether they did
      ...['/pictures/:path*', '/seasons/:file', '/mascots/:file', '/poke-helper.png'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      })),
    ]),
};

export default createNextIntlPlugin()(nextConfig);
