import type { Locale } from '@/i18n/locales';

/** The addresses of the pictures shared links show, which are drawn when they're asked for (app/og). */

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** What the home page's picture is called, as it has no name in its address. */
export const HOME = 'home';

/** How long a page's picture stays right, in seconds: what the bot is doing changes all the time, and texts only with the site. */
export function lifetimeOf(page: string) {
  if (page === 'status') return MINUTE;
  return page.startsWith('leaderboard') ? 5 * MINUTE : 24 * HOUR;
}

/**
 * Where a page's picture is. Chat apps and social sites keep a picture for as long as its address stays the same, so it has the time in it
 * and changes once the picture is out of date.
 * @param query What the page shows, like the period of a leaderboard. Null for what's left as it is.
 */
export function pictureUrl(locale: Locale, path: string, query: Record<string, string | null> = {}) {
  const page = path.slice(1) || HOME;
  const asked = Object.entries(query).filter((entry): entry is [string, string] => entry[1] !== null);
  const version = Math.floor(Date.now() / 1000 / lifetimeOf(page));
  return `/og/${locale}/${page}.png?${new URLSearchParams([...asked, ['v', version.toString(36)]])}`;
}
