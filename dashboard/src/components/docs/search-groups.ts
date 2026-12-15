import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import type { SearchGroup } from '@/components/docs/search';
import { GROUPS, GUIDES, guidePath } from '@/lib/docs';
import { idOf, titlesOf } from '@/lib/headings';
import { commandId, type MenuCommand, referenceIn } from '@/lib/reference';
import { readText } from '@/lib/texts';

export async function searchGroups(): Promise<SearchGroup[]> {
  const t = await getTranslations();
  const locale = await getLocale();
  const commandsTitle = t('docs.search.commands');

  const parts = await Promise.all(
    GUIDES.map(async ({ slug }) =>
      titlesOf(await readText('docs', slug, locale))
        // Every guide has that one, so it says nothing in a search
        .filter((part) => part !== commandsTitle)
        .map((part) => ({ title: part, about: t(`guides.${slug}.title`), href: `${guidePath(slug)}#${idOf(part)}` })),
    ),
  );
  return [
    {
      label: t('docs.search.guides'),
      entries: GROUPS.flatMap(({ label, guides }) =>
        guides.map(({ slug }) => ({
          title: t(`guides.${slug}.title`),
          about: t(`guides.${slug}.about`),
          topic: t(`docs.groups.${label}`),
          href: guidePath(slug),
        })),
      ),
    },
    {
      label: commandsTitle,
      entries: referenceIn(locale).commands.map((command) => ({
        title: command.kind === 'slash' ? `/${command.name}` : [t(`docs.targets.${command.kind}`), 'Apps', command.name].join(' > '),
        about: command.kind === 'slash' ? (command.description ?? '') : t(`docs.menus.${command.id as MenuCommand}`),
        href: `${guidePath('commands')}#${commandId(command)}`,
      })),
    },
    { label: t('docs.search.parts'), entries: parts.flat() },
  ];
}
