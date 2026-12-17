import 'server-only';

import type { Locale } from '@/i18n/locales';
import { GUIDES } from '@/lib/docs';
import { HOME } from '@/lib/share-link';
import { globalCounting, globalLeveling, type Query, serverCounting, serverLeveling } from '@/share/boards';
import { status } from '@/share/status';
import { changelog, docs, faq, guide, home, legal, login } from '@/share/texts';

/** What the picture of a page shows, by its address without the first slash, or null for one without a picture of its own. */
export async function pictureOf(locale: Locale, page: string, query: Query) {
  const [first, second, third, ...rest] = page.split('/');
  if (rest.length > 0) return null;
  switch (first) {
    case 'docs': {
      const found = GUIDES.find(({ slug }) => slug === second);
      if (third) return null;
      return found ? guide(locale, found.slug) : second ? null : docs(locale);
    }
    case 'leaderboard':
      if (!second) return globalCounting(locale, query);
      if (second === 'leveling') return third ? null : globalLeveling(locale, query);
      if (!third) return serverLeveling(locale, second, query);
      return third === 'counting' ? serverCounting(locale, second) : null;
  }
  if (second) return null;
  switch (first) {
    case HOME:
      return home(locale);
    case 'status':
      return status(locale);
    case 'faq':
      return faq(locale);
    case 'changelog':
      return changelog(locale);
    case 'imprint':
    case 'privacy':
    case 'terms':
      return legal(locale, first);
    case 'login':
      return login(locale, query('page'));
    default:
      return null;
  }
}
