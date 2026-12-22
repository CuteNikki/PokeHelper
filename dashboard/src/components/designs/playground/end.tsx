'use client';

import { useTranslations } from 'next-intl';

import { ROOMS, useTrainer } from '@/components/designs/playground/trainer';

/** The last title of the page, which knows how far whoever plays got. */
export function EndTitle() {
  const t = useTranslations('designs.playground.end');
  const { level, done } = useTrainer();
  return (
    <>
      <h2 className='max-w-2xl font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl'>
        {level > 0 ? t('played', { level }) : t('title')}
      </h2>
      <p className='mt-4 max-w-xl text-lg text-pretty text-muted-foreground'>{done.size === ROOMS.length ? t('all') : t('text')}</p>
    </>
  );
}
