/**
 * What the bot can do, in the order it's listed everywhere: /help, the docs, the site's Features menu and the dashboard. Change it here and
 * all of them follow: `bun run docs` writes it for the dashboard, and tests check that each place keeps to it.
 */

/** The groups everything is in, in order. */
export const CATALOG_GROUPS = ['fun', 'community', 'messages', 'server', 'personal'] as const;
export type CatalogGroup = (typeof CATALOG_GROUPS)[number];

export interface CatalogEntry {
  /** Its page in the docs and on the dashboard, where it has one. */
  slug: string;
  group: CatalogGroup;
  /** The folder of its commands, which is its category in /help, if that isn't the slug. Several guides can share one, like the Pokémon ones. */
  folder?: string;
  /** Whether it has a page in the docs. General commands only have their category in /help. */
  guide?: false;
}

export const CATALOG: readonly CatalogEntry[] = [
  { slug: 'pokedex', group: 'fun', folder: 'pokemon' },
  { slug: 'guess', group: 'fun', folder: 'pokemon' },
  { slug: 'friend-codes', group: 'fun', folder: 'pokemon' },
  { slug: 'actions', group: 'fun' },

  { slug: 'leveling', group: 'community' },
  { slug: 'birthdays', group: 'community' },
  { slug: 'giveaways', group: 'community' },
  { slug: 'starboard', group: 'community' },
  { slug: 'suggestions', group: 'community' },
  { slug: 'counting', group: 'community' },

  { slug: 'welcome', group: 'messages' },
  { slug: 'custom-messages', group: 'messages' },
  { slug: 'tags', group: 'messages' },
  { slug: 'role-menus', group: 'messages' },
  { slug: 'sticky-messages', group: 'messages' },
  { slug: 'social-alerts', group: 'messages' },

  { slug: 'tickets', group: 'server' },
  { slug: 'modmail', group: 'server' },
  { slug: 'moderation', group: 'server' },
  { slug: 'role-tools', group: 'server' },
  { slug: 'logs', group: 'server' },
  { slug: 'temporary-voice', group: 'server' },
  { slug: 'stats-channels', group: 'server' },
  { slug: 'bot-look', group: 'server' },

  { slug: 'reminders', group: 'personal' },
  { slug: 'away', group: 'personal' },
  { slug: 'general', group: 'personal', guide: false },
];

/** The folder of an entry's commands, its category in /help. */
export const folderOf = (entry: CatalogEntry) => entry.folder ?? entry.slug;

/** The categories of /help, in order, each once, with their group. */
export const HELP_CATEGORIES: readonly { folder: string; group: CatalogGroup }[] = CATALOG.filter(
  (entry, index) => CATALOG.findIndex((other) => folderOf(other) === folderOf(entry)) === index,
).map((entry) => ({ folder: folderOf(entry), group: entry.group }));
