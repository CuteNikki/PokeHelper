import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { siteUrl } from '@/lib/metadata';

/** Search engines may read the site, but not the dashboard, the appeal page or the login, which only lead to Discord. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  // The site's address is only known when it runs
  await connection();
  const url = siteUrl();
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/dashboard', '/appeal', '/login', '/invite', '/api/'] },
    ...(url && { sitemap: new URL('/sitemap.xml', url).href }),
  };
}
