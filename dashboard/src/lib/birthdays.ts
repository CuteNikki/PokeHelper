import type { BirthdaysAnswer } from 'bot/api';

import type { Messages } from 'next-intl';

import {
  boxOf,
  cardBlock,
  dividerBlock,
  type EditorTexts,
  type Example,
  EXAMPLE_COLORS,
  type MessageContent,
  picturesBlock,
  slotExamples,
  textBlock,
  withLook,
  withPicture,
} from '@/lib/message';
import { fillPlaceholders, isKnownPlaceholder, type MessageData, PLACEHOLDER_PATTERN, PLAIN } from '@/lib/placeholders';

/** The placeholder that puts in the line about the age, which is written below the message. */
export const AGE_LINE = 'age.text';

/** What the placeholders of the message and of the line about the age are filled with, with the line as it's on the page, saved or not. */
export function birthdayPlaceholders(line: string, { placeholders }: BirthdaysAnswer): Record<'message' | 'line', MessageData['placeholders']> {
  const inLine = Object.fromEntries(Object.entries(placeholders).filter(([name]) => name !== AGE_LINE));
  const filled = { '': fillPlaceholders(line, { placeholders: inLine }).trim() };
  // As plain text too, like in a button's label, unless the line has something that can only be a mention, like the bot sees it
  const plain = [...line.matchAll(PLACEHOLDER_PATTERN)].every((match) => isKnownPlaceholder(match, { placeholders: inLine }, true));
  const ageLine = plain ? { ...filled, [PLAIN]: fillPlaceholders(line, { placeholders: inLine }, 'plain').trim() } : filled;
  return { message: { ...placeholders, [AGE_LINE]: ageLine }, line: inLine };
}

/** Messages to start from: the default one, the same without a box, and ones from a quiet line to a party. */
export function birthdayExamples({ defaults, cards }: BirthdaysAnswer, t: EditorTexts): Example[] {
  const example = (name: keyof Messages['editor']['example'], parts: MessageContent['parts']): Example => ({
    name: t(`example.${name}.name`),
    description: t(`example.${name}.about`),
    content: { parts },
  });
  // Raw, as the texts have the placeholders' braces
  const text = (key: keyof Messages['editor']['exampleText']) => t.raw(`exampleText.${key}`) as string;
  return [
    ...slotExamples(defaults.content, null, t),
    example('line', [textBlock('line', text('birthdayLine'))]),
    example('quiet', [textBlock('quiet', text('birthdayQuiet'))]),
    example('portrait', [boxOf('portrait-box', null, [withPicture('portrait-text', text('birthdayPortrait'), '{user.avatar}')])]),
    example('party', [
      boxOf('party-box', EXAMPLE_COLORS.pink, [
        textBlock('party-title', text('birthdayParty')),
        picturesBlock('party-picture', '{user.avatar}'),
        textBlock('party-text', text('birthdayPartyText')),
        dividerBlock('party-divider'),
        textBlock('party-footer', text('birthdayPartyFooter')),
      ]),
    ]),
    example('greetingCard', [
      boxOf('card-box', EXAMPLE_COLORS.orange, [
        withPicture('card-text', text('birthdayCard'), '{server.icon}'),
        dividerBlock('card-divider', false),
        textBlock('card-wishes', text('birthdayCardWishes')),
      ]),
    ]),
    ...withLook(cards.presets.birthday, 'pastel', (look) =>
      example('drawnBirthday', [textBlock('drawn-text', text('birthdayLine')), cardBlock('drawn-card', look)]),
    ),
  ];
}
