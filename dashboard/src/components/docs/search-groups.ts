import 'server-only';

import type { SearchGroup } from '@/components/docs/search';
import { GROUPS, GUIDES, guidePath } from '@/lib/docs';
import { idOf, titlesOf } from '@/lib/headings';
import { commandId, COMMANDS, MENU_ABOUT, stepsOf } from '@/lib/reference';
import { readText } from '@/lib/texts';

/** Every guide has this part, so it says nothing in a search. */
const COMMANDS_TITLE = 'Commands';

export async function searchGroups(): Promise<SearchGroup[]> {
  const parts = await Promise.all(
    GUIDES.map(async ({ slug, title }) =>
      titlesOf(await readText('docs', slug))
        .filter((part) => part !== COMMANDS_TITLE)
        .map((part) => ({ title: part, about: title, href: `${guidePath(slug)}#${idOf(part)}` })),
    ),
  );
  return [
    {
      label: 'Guides',
      entries: GROUPS.flatMap(({ label, guides }) =>
        guides.map(({ slug, title, description }) => ({ title, about: description, topic: label, href: guidePath(slug) })),
      ),
    },
    {
      label: 'Commands',
      entries: COMMANDS.map((command) => ({
        title: stepsOf(command).join(' > '),
        about: command.description ?? MENU_ABOUT[command.name] ?? '',
        href: `${guidePath('commands')}#${commandId(command)}`,
      })),
    },
    { label: 'In the guides', entries: parts.flat() },
  ];
}
