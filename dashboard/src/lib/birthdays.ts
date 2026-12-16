import type { BirthdaysAnswer } from 'bot/api';

import { boxOf, type EditorTexts, type Example, slotExamples, textBlock } from '@/lib/message';
import { fillPlaceholders, type MessageData } from '@/lib/placeholders';

/** The placeholder that puts in the line about the age, which is written below the message. */
export const AGE_LINE = 'age.text';

/** What the placeholders of the message and of the line about the age are filled with, with the line as it's on the page, saved or not. */
export function birthdayPlaceholders(line: string, { placeholders }: BirthdaysAnswer): Record<'message' | 'line', MessageData['placeholders']> {
  const inLine = Object.fromEntries(Object.entries(placeholders).filter(([name]) => name !== AGE_LINE));
  return { message: { ...placeholders, [AGE_LINE]: { '': fillPlaceholders(line, { placeholders: inLine }).trim() } }, line: inLine };
}

/** Messages to start from: the default one, the same without a box, a single line, and one with their picture. */
export const birthdayExamples = (defaults: BirthdaysAnswer['defaults'], t: EditorTexts): Example[] => [
  ...slotExamples(defaults.content, null, t),
  {
    name: t('example.line.name'),
    description: t('example.line.about'),
    // Raw, as the text has the placeholders' braces
    content: { parts: [textBlock('line', t.raw('exampleText.birthdayLine') as string)] },
  },
  {
    name: t('example.portrait.name'),
    description: t('example.portrait.about'),
    content: {
      parts: [
        boxOf('portrait-box', null, [
          {
            id: 'portrait-text',
            type: 'text',
            text: t.raw('exampleText.birthdayPortrait') as string,
            accessory: { type: 'picture', picture: { id: 'portrait-picture', source: { url: '{user.avatar}' }, description: null, spoiler: false } },
          },
        ]),
      ],
    },
  },
];
