import 'server-only';

import type { Locale } from '@/i18n/locales';
import { CATALOG_ENTRIES } from '@/lib/catalog';
import type { GuideSlug } from '@/lib/docs';
import { type BotCommand, referenceIn } from '@/lib/reference';
import { readText } from '@/lib/texts';

/** The block of a guide with its commands, like in `docs/en/pokedex.md`: their category, and which of them if not all. */
const COMMANDS = /^```commands\n([\w-]+)(?::([^\n]+))?\n```/m;

/** The commands of a feature, the ones its guide lists. */
export async function commandsOf(slug: GuideSlug, locale: Locale): Promise<BotCommand[]> {
  const [, category = CATALOG_ENTRIES.find((entry) => entry.slug === slug)?.folder ?? slug, names] = COMMANDS.exec(await readText('docs', slug, locale)) ?? [];
  const wanted = names?.split(',').map((name) => name.trim());
  return referenceIn(locale).commands.filter((command) => command.category === category && (!wanted || wanted.includes(command.id)));
}
