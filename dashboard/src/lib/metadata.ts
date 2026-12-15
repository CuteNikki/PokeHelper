import 'server-only';

import { getLocale } from 'next-intl/server';
import type { Metadata } from 'next';

import type { Locale } from '@/i18n/locales';

export const SITE_NAME = 'Poke Helper';

/** The picture a shared link shows: the bot's banner, made by the bot's art/site.ts at the size it's named with here. */
const CARD = { url: '/card.png', width: 1200, height: 630, alt: 'Poke Helper' };

/** The languages as Open Graph names them. */
const OPEN_GRAPH_LOCALES: Record<Locale, string> = { en: 'en_US', de: 'de_DE' };

/** Where the site is, from the environment. Missing while it's built, when nothing needs it. */
export function siteUrl() {
  const url = process.env.DASHBOARD_URL;
  return url ? new URL(url) : undefined;
}

/**
 * A page's title, description and address, the same in search results and in the preview of a shared link. A page's own
 * Open Graph fields replace its layout's, so each page gets all of them. Without a title it's the home page's.
 */
export async function pageMetadata({ title, description, path }: { title?: string; description: string; path: string }): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const shown = title ?? SITE_NAME;
  return {
    ...(title && { title }),
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: SITE_NAME, locale: OPEN_GRAPH_LOCALES[locale], url: path, title: shown, description, images: CARD },
    twitter: { card: 'summary_large_image', title: shown, description, images: CARD },
  };
}

/** For pages behind the login, and the login itself: nothing for search engines, and the site's own card when shared. */
export const PRIVATE: Metadata = {
  robots: { index: false, follow: false },
  openGraph: { siteName: SITE_NAME, images: CARD },
  twitter: { card: 'summary_large_image', images: CARD },
};
