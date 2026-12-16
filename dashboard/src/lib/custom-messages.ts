import type { CustomMessageAnswer, CustomMessageSettings, UploadedPicture } from 'bot/api';
import type { Messages, useTranslations } from 'next-intl';

import { boxOf, type Example, type MessageButton, partsProblem, type Problem, textBlock, uploadsOf } from '@/lib/message';

/** Why a message can't be saved yet: something of what it says, or one of these, by its text in customMessagesPage.problems. */
export type MessageProblem = { part: Problem } | { message: keyof Messages['customMessagesPage']['problems']; max?: number };

export const MEGABYTE = 1024 * 1024;

/** Why the settings can't be saved yet, or null if they can. An empty message can be, only not posted. The bot checks them again. */
export function customMessageProblem(
  { name, content }: CustomMessageSettings,
  files: ReadonlyMap<string, UploadedPicture>,
  limits: CustomMessageAnswer['limits'],
): MessageProblem | null {
  if (!name.trim()) return { message: 'name' };
  const part = partsProblem(content, false);
  if (part) return { part };
  const uploads = uploadsOf(content);
  if (uploads.length > limits.uploads) return { message: 'uploads', max: limits.uploads };
  if (uploads.reduce((sum, id) => sum + (files.get(id)?.size ?? 0), 0) > limits.uploadSize) {
    return { message: 'uploadSize', max: limits.uploadSize / MEGABYTE };
  }
  return null;
}

/** The color of the examples' boxes, the bot's blue. */
const EXAMPLE_COLOR = 0x3b4cca;

/** Messages to start from, in the page's language. */
export function customMessageExamples(t: ReturnType<typeof useTranslations<'customMessagesPage'>>): Example[] {
  const example = (name: 'rules' | 'news' | 'links', parts: Example['content']['parts']): Example => ({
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
      boxOf('rules-box', EXAMPLE_COLOR, [
        textBlock('rules-title', t('exampleText.rulesTitle')),
        textBlock('rules-list', t('exampleText.rulesList')),
        { id: 'rules-divider', type: 'divider', line: true, spacing: 'small' },
        textBlock('rules-end', t('exampleText.rulesEnd')),
      ]),
    ]),
    example('news', [
      boxOf('news-box', EXAMPLE_COLOR, [textBlock('news-title', t('exampleText.newsTitle')), textBlock('news-text', t('exampleText.newsText'))]),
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
  ];
}
