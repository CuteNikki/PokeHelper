import type { Messages } from 'next-intl';

import catalog from '@/lib/catalog.json';

/**
 * What the bot can do, in the order it's listed everywhere: the docs, the site's Features menu, the dashboard and /help in Discord. It's the
 * bot's (src/utility/catalog.ts), which `bun run docs` writes here.
 */
export type CatalogGroup = Exclude<keyof Messages['docs']['groups'], 'basics'>;

export interface CatalogEntry {
  slug: string;
  group: CatalogGroup;
  folder?: string;
  guide?: false;
}

export const CATALOG_GROUPS = catalog.groups as CatalogGroup[];
export const CATALOG_ENTRIES = catalog.entries as CatalogEntry[];
