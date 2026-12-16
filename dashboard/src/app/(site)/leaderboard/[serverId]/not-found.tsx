import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { GLOBAL_PATH } from '@/lib/leaderboard';

/** A server without the bot, or with its leaderboards kept private: they all look the same from here. */
export default async function NotFound() {
  const t = await getTranslations('leaderboard.notFound');
  return (
    <div className='shell reveal-load py-20 text-center sm:py-28'>
      <h1 className='font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t('title')}</h1>
      <p className='mx-auto mt-3 max-w-xl text-lg text-pretty text-muted-foreground'>{t('text')}</p>
      <Button asChild className='mt-8 h-11 rounded-xl px-6 text-base'>
        <Link href={GLOBAL_PATH}>{t('button')}</Link>
      </Button>
    </div>
  );
}
