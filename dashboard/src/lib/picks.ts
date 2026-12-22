import type { FeatureName } from 'bot/api';

import { FEATURES, type GuideSlug } from '@/lib/docs';

/** What someone picked for their server on the website, which is their list on the dashboard. Kept in a cookie, so both know it. */
export const PICKS_COOKIE = 'picks';
const LIFETIME = 30 * 24 * 60 * 60;
const SEPARATOR = '.';

/** What can be picked: every feature that has to be set up, in the catalog's order. */
export const PICKABLE: { slug: GuideSlug; feature: FeatureName }[] = FEATURES.flatMap(({ guides }) => guides).flatMap(({ slug, feature }) =>
  feature ? [{ slug, feature }] : [],
);

const inOrder = (slugs: GuideSlug[]) => PICKABLE.map(({ slug }) => slug).filter((slug) => slugs.includes(slug));

/** Only what can be picked, whatever is in the cookie. */
export const readPicks = (value: string | undefined) => inOrder((value ?? '').split(SEPARATOR) as GuideSlug[]);

/** The cookie as a browser sets it, or gone without any picks. */
export const picksCookie = (picks: GuideSlug[]) =>
  `${PICKS_COOKIE}=${inOrder(picks).join(SEPARATOR)}; path=/; max-age=${picks.length > 0 ? LIFETIME : 0}; samesite=lax`;

/** Lists to start from, by what a server is like. Their names are in the messages under designs.planner.presets. */
export const PRESETS = [
  { key: 'new', slugs: ['welcome', 'role-menus', 'custom-messages', 'logs'] },
  { key: 'lively', slugs: ['counting', 'leveling', 'giveaways', 'starboard', 'birthdays'] },
  { key: 'trading', slugs: ['role-menus', 'temporary-voice', 'sticky-messages', 'leveling'] },
  { key: 'big', slugs: ['welcome', 'role-menus', 'tags', 'suggestions', 'tickets', 'logs', 'stats-channels'] },
] as const satisfies { key: string; slugs: GuideSlug[] }[];
