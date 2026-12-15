'use client';

import { useTranslations } from 'next-intl';
import { Center } from '@/components/center';
import { Button } from '@/components/ui/button';

/** Mostly the bot restarting, which every page needs. The server's log says what it was. */
export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations('crash');
  return (
    <Center title={t('title')}>
      <p className='text-muted-foreground'>{t('text')}</p>
      <Button className='h-11 rounded-xl px-6 text-base' onClick={() => retry()}>
        {t('button')}
      </Button>
    </Center>
  );
}
