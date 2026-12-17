import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Center } from '@/components/center';
import { Button } from '@/components/ui/button';
import { LINKS } from '@/lib/site';
import { guideFor } from '@/lib/docs';
import { single } from '@/lib/leaderboard';
import { PRIVATE, shareMetadata } from '@/lib/metadata';
import { featureAt } from '@/lib/pages';

export async function generateMetadata({ searchParams }: PageProps<'/login'>): Promise<Metadata> {
  const [t, tGuides, { returnTo }] = await Promise.all([getTranslations('login'), getTranslations('guides'), searchParams]);
  // Whoever shares a link to the dashboard shares this page, as who's asked for its preview isn't logged in
  const feature = featureAt(single(returnTo) ?? '');
  return {
    title: t('title'),
    ...PRIVATE,
    ...(await shareMetadata({
      title: tGuides(`${feature ? guideFor(feature.feature).slug : 'dashboard'}.title`),
      description: t('text'),
      path: '/login',
      query: { page: feature?.path ?? null },
    })),
  };
}

export default async function Page({ searchParams }: PageProps<'/login'>) {
  const [t, tFooter] = await Promise.all([getTranslations('login'), getTranslations('site.footer')]);
  const { error, returnTo } = await searchParams;
  const problem = error === 'failed' || error === 'expired' ? t(`errors.${error}`) : undefined;
  const query = typeof returnTo === 'string' ? `?${new URLSearchParams({ returnTo })}` : '';

  return (
    <Center title={t('title')}>
      <p className='text-muted-foreground'>{t('text')}</p>
      {problem && (
        <p role='alert' className='text-sm text-destructive'>
          {problem}
        </p>
      )}
      <Button asChild className='h-11 rounded-xl px-6 text-base'>
        <a href={`/api/auth/login${query}`}>{t('button')}</a>
      </Button>
      <p className='text-sm text-muted-foreground'>{t('sees')}</p>
      <div className='grid w-full gap-2 border-t pt-5 text-xs text-muted-foreground'>
        <p>{t('disclaimer')}</p>
        <nav className='flex flex-wrap justify-center gap-x-4 gap-y-1'>
          {(['privacy', 'terms', 'imprint'] as const).map((page) => (
            <Link key={page} href={LINKS[page]} className='underline underline-offset-4 hover:text-foreground'>
              {tFooter(page)}
            </Link>
          ))}
        </nav>
      </div>
    </Center>
  );
}
