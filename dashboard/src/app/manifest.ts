import type { MetadataRoute } from 'next';

import { SITE_NAME } from '@/lib/metadata';

/** For installing the site as an app, with the icons Next serves from this folder. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    start_url: '/dashboard',
    display: 'standalone',
    icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }],
  };
}
