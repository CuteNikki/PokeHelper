import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import type { MessageData } from '@/lib/placeholders';
import { referenceIn } from '@/lib/reference';

/** What each placeholder and style is, for an editor whose texts take them: the bot's own words, by their names without braces. */
export async function placeholderDescriptions(): Promise<MessageData['descriptions']> {
  const reference = referenceIn(await getLocale());
  const t = await getTranslations('editor.text');
  return {
    placeholders: Object.fromEntries(reference.placeholders.map(({ label, description }) => [label.slice(1, -1), description])),
    styles: { ...Object.fromEntries(reference.dateStyles.map(({ label, description }) => [label, description])), ordinal: t('ordinal') },
  };
}
