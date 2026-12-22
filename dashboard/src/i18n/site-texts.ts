import type messages from './messages/en.json';

type Messages = typeof messages;

/**
 * The texts that components in the browser use on the pages outside the dashboard. Only these are sent along with them, as all of them would
 * be most of what a page downloads. What's written by the server isn't in here, and the dashboard's pages get every text, by their layout.
 */
export const SITE_TEXTS = [
  'common',
  'crash',
  'dashboard',
  'demos',
  'designs',
  'docs',
  'guides',
  'home',
  'insights',
  'leaderboard',
  'pages',
  'site',
] as const satisfies (keyof Messages)[];

export const siteTexts = (texts: Messages) => Object.fromEntries(SITE_TEXTS.map((name) => [name, texts[name]]));
