'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { type MessageData, unknownPlaceholders } from '@/lib/placeholders';

/** Says which placeholders of texts don't exist, which are posted as they were typed. */
export function UnknownPlaceholders({ texts, data }: { texts: string[]; data: MessageData }) {
  const t = useTranslations('welcomePage');
  const unknown = unknownPlaceholders(texts, data);
  if (unknown.length === 0) return null;
  return (
    <p role='status' className='flex gap-2 text-sm'>
      <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
      <span className='min-w-0 wrap-break-word'>{t('unknown', { list: unknown.join(', '), count: unknown.length })}</span>
    </p>
  );
}
