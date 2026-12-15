import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';

import { Center } from '@/components/center';
import { Button } from '@/components/ui/button';
import { PRIVATE } from '@/lib/metadata';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('login');
  return { title: t('title'), ...PRIVATE };
}

export default async function Page({ searchParams }: PageProps<'/login'>) {
  const t = await getTranslations('login');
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
      <p className='text-xs text-muted-foreground'>{t('sees')}</p>
    </Center>
  );
}
