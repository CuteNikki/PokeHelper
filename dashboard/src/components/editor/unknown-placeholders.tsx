'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { buttonLinksOf, buttonTemplatesOf, filledLink, type MessageContent } from '@/lib/message';
import { isLinkTemplate, mentionPlaceholders, type MessageData, unknownPlaceholders } from '@/lib/placeholders';

/**
 * Says which placeholders of texts don't exist, and which of the buttons' labels and links can only be a mention, which they can't show.
 * Both are posted as they were typed. Also which buttons' links aren't links once filled in, as those buttons are left out.
 */
export function UnknownPlaceholders({ texts, content, data }: { texts: string[]; content?: MessageContent; data: MessageData }) {
  const t = useTranslations('welcomePage');
  const warnings = placeholderWarnings(texts, content, data, t);
  return warnings.map((warning) => (
    <p key={warning} role='status' className='flex gap-2 text-sm'>
      <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
      <span className='min-w-0 wrap-break-word'>{warning}</span>
    </p>
  ));
}

/** What's said about the placeholders of texts and of the content's buttons, or nothing if all are right. */
export function placeholderWarnings(
  texts: string[],
  content: MessageContent | undefined,
  data: MessageData,
  t: ReturnType<typeof useTranslations<'welcomePage'>>,
): string[] {
  const buttons = content ? buttonTemplatesOf(content) : [];
  const unknown = unknownPlaceholders(texts, data, buttons);
  const mentions = mentionPlaceholders(buttons, data);
  const broken = [...new Set(content ? buttonLinksOf(content).filter((url) => isLinkTemplate(url) && !filledLink(url, data)) : [])];
  return [
    ...(unknown.length > 0 ? [t('unknown', { list: unknown.join(', '), count: unknown.length })] : []),
    ...(mentions.length > 0 ? [t('mentionInButton', { list: mentions.join(', '), count: mentions.length })] : []),
    ...broken.map((url) => t('brokenLink', { url })),
  ];
}
