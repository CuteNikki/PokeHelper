import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { GUIDES, guidePath } from '@/lib/docs';
import { siteUrl } from '@/lib/metadata';

/** The site's public pages. Each one is in both languages at the same address, by the reader's choice. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The site's address is only known when it runs
  await connection();
  const url = siteUrl();
  if (!url) return [];
  const paths = ['/', '/docs', ...GUIDES.map(({ slug }) => guidePath(slug)), '/faq', '/changelog', '/status', '/privacy', '/terms', '/imprint'];
  return paths.map((path) => ({ url: new URL(path, url).href }));
}
