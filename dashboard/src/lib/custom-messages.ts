import type { CustomMessageAnswer, CustomMessageSettings, UploadedPicture } from 'bot/api';
import type { Messages, useTranslations } from 'next-intl';

import {
  boxOf,
  cardBlock,
  countCards,
  dividerBlock,
  type Example,
  EXAMPLE_COLORS,
  type MessageButton,
  partsProblem,
  type Problem,
  textBlock,
  uploadsOf,
  withLook,
} from '@/lib/message';

/** Why a message can't be saved yet: something of what it says, or one of these, by its text in customMessagesPage.problems. */
export type MessageProblem = { part: Problem } | { message: keyof Messages['customMessagesPage']['problems']; max?: number };

export const MEGABYTE = 1024 * 1024;

/** Why the settings can't be saved yet, or null if they can. An empty message can be, only not posted. The bot checks them again. */
export function customMessageProblem(
  { name, content }: Pick<CustomMessageSettings, 'name' | 'content'>,
  files: ReadonlyMap<string, UploadedPicture>,
  limits: Pick<CustomMessageAnswer['limits'], 'uploads' | 'uploadSize'>,
): MessageProblem | null {
  if (!name.trim()) return { message: 'name' };
  const part = partsProblem(content, false);
  if (part) return { part };
  const uploads = uploadsOf(content);
  if (uploads.length + countCards(content) > limits.uploads) return { message: 'uploads', max: limits.uploads };
  if (uploads.reduce((sum, id) => sum + (files.get(id)?.size ?? 0), 0) > limits.uploadSize) {
    return { message: 'uploadSize', max: limits.uploadSize / MEGABYTE };
  }
  return null;
}

/** Messages to start from, in the page's language. */
export function customMessageExamples({ cards }: Pick<CustomMessageAnswer, 'cards'>, t: ReturnType<typeof useTranslations<'customMessagesPage'>>): Example[] {
  const example = (name: keyof Messages['customMessagesPage']['examples'], parts: Example['content']['parts']): Example => ({
    name: t(`examples.${name}.name`),
    description: t(`examples.${name}.about`),
    content: { parts },
  });
  const link = (id: string, label: string): MessageButton => ({
    id,
    label,
    emoji: null,
    color: 'secondary',
    action: { type: 'link', url: 'https://example.com' },
  });
  return [
    example('rules', [
      boxOf('rules-box', EXAMPLE_COLORS.blue, [
        textBlock('rules-title', t('exampleText.rulesTitle')),
        textBlock('rules-list', t('exampleText.rulesList')),
        dividerBlock('rules-divider'),
        textBlock('rules-end', t('exampleText.rulesEnd')),
      ]),
    ]),
    example('news', [
      boxOf('news-box', EXAMPLE_COLORS.blue, [textBlock('news-title', t('exampleText.newsTitle')), textBlock('news-text', t('exampleText.newsText'))]),
      { id: 'news-buttons', type: 'buttons', buttons: [link('news-button', t('exampleText.newsButton'))] },
    ]),
    example('links', [
      textBlock('links-text', t('exampleText.linksText')),
      {
        id: 'links-buttons',
        type: 'buttons',
        buttons: [
          link('links-website', t('exampleText.linksWebsite')),
          link('links-videos', t('exampleText.linksVideos')),
          link('links-shop', t('exampleText.linksShop')),
        ],
      },
    ]),
    example('event', [
      boxOf('event-box', EXAMPLE_COLORS.purple, [
        textBlock('event-title', t('exampleText.eventTitle')),
        textBlock('event-details', t('exampleText.eventDetails')),
        dividerBlock('event-divider'),
        textBlock('event-text', t('exampleText.eventText')),
      ]),
      { id: 'event-buttons', type: 'buttons', buttons: [link('event-button', t('exampleText.eventButton'))] },
    ]),
    example('faq', [
      textBlock('faq-title', t('exampleText.faqTitle')),
      boxOf('faq-box', EXAMPLE_COLORS.blurple, [
        textBlock('faq-1', t('exampleText.faq1')),
        dividerBlock('faq-divider-1', false),
        textBlock('faq-2', t('exampleText.faq2')),
        dividerBlock('faq-divider-2', false),
        textBlock('faq-3', t('exampleText.faq3')),
      ]),
      textBlock('faq-end', t('exampleText.faqEnd')),
    ]),
    example('roles', [
      boxOf('roles-box', EXAMPLE_COLORS.green, [textBlock('roles-title', t('exampleText.staffTitle')), textBlock('roles-list', t('exampleText.staffList'))]),
    ]),
    ...withLook(cards.presets.custom, 'pastel', (look) =>
      example('drawnNews', [
        cardBlock('drawn-news-card', look),
        textBlock('drawn-news-title', t('exampleText.newsTitle')),
        textBlock('drawn-news-text', t('exampleText.newsText')),
      ]),
    ),
  ];
}
