import 'server-only';

import { getLocale } from 'next-intl/server';
import type { Metadata } from 'next';

import type { Locale } from '@/i18n/locales';
import { pictureUrl } from '@/lib/share-link';

export const SITE_NAME = 'Poke Helper';

/** The size of the pictures shared links show, which chat apps and social sites expect. */
export const PICTURE_SIZE = { width: 1200, height: 630 };

/** The languages as Open Graph names them. */
const OPEN_GRAPH_LOCALES: Record<Locale, string> = { en: 'en_US', de: 'de_DE' };

/** Where the site is, from the environment. Missing while it's built, when nothing needs it. */
export function siteUrl() {
  const url = process.env.DASHBOARD_URL;
  return url ? new URL(url) : undefined;
}

interface Shared {
  title: string;
  description: string;
  path: string;
  /** What's picked on the page and changes its picture, like the period of a leaderboard. */
  query?: Record<string, string | null>;
}

/** What a link to a page shows when it's shared: its title, what it's about and a picture with what's on it. */
export async function shareMetadata({ title, description, path, query }: Shared): Promise<Pick<Metadata, 'openGraph' | 'twitter'>> {
  const locale = (await getLocale()) as Locale;
  const images = { url: pictureUrl(locale, path, query), ...PICTURE_SIZE, type: 'image/png', alt: `${title}: ${description}` };
  return {
    openGraph: { type: 'website', siteName: SITE_NAME, locale: OPEN_GRAPH_LOCALES[locale], url: path, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

/**
 * A page's title, description and address, in search results and in the preview of a shared link. A page's own Open Graph fields replace
 * its layout's, so each page gets all of them. Without a title it's the home page's.
 * @param now What's on the page right now, for a shared link. Search engines keep the description for long, so it's only there.
 */
export async function pageMetadata({
  title,
  description,
  now = description,
  path,
  query,
}: Omit<Shared, 'title'> & { title?: string; now?: string }): Promise<Metadata> {
  return {
    ...(title && { title }),
    description,
    alternates: { canonical: path },
    ...(await shareMetadata({ title: title ?? SITE_NAME, description: now, path, query })),
  };
}

/** For pages behind the login, and the login itself: nothing for search engines. A shared link to them shows the login's picture. */
export const PRIVATE: Metadata = { robots: { index: false, follow: false } };
