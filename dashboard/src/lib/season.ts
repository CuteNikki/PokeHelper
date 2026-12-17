import 'server-only';

import type { ThemeName } from 'bot/api';

import { fetchTheme } from '@/lib/bot';

/**
 * The season the website wears: the theme on the bot's profile, which changes with the calendar and can be picked by hand. Kept for a
 * while, as every page asks, and asked for again in the background once it's old, so only the very first page waits for the bot.
 */

/** How long the theme is kept before it's asked for again. It changes at midnight, so a few minutes late at most. */
const KEPT = 5 * 60 * 1000;
/** Without the bot, its everyday look, asked for again sooner. */
const KEPT_WITHOUT_BOT = 60 * 1000;
const FALLBACK: ThemeName = 'standard';

let kept: { season: ThemeName; until: number } | null = null;
let asking: Promise<ThemeName> | null = null;

function ask(): Promise<ThemeName> {
  asking ??= fetchTheme()
    .then((season) => {
      kept = { season, until: Date.now() + KEPT };
      return season;
    })
    .catch(() => {
      // It's restarting or offline: what it wore before, if anything
      const season = kept?.season ?? FALLBACK;
      kept = { season, until: Date.now() + KEPT_WITHOUT_BOT };
      return season;
    })
    .finally(() => {
      asking = null;
    });
  return asking;
}

export async function currentSeason(): Promise<ThemeName> {
  // While working on it, a theme picked with /dev theme shows on the next page
  if (!kept || process.env.NODE_ENV === 'development') return ask();
  if (kept.until < Date.now()) void ask();
  return kept.season;
}
