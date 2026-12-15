import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { Center } from '@/components/center';
import { Account } from '@/components/site/account';
import { Button } from '@/components/ui/button';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <Center title={t('title')} account={<Account />}>
      <p className='text-muted-foreground'>{t('text')}</p>
      <Button asChild className='h-11 rounded-xl px-6 text-base'>
        <Link href='/dashboard' prefetch={false}>
          {t('button')}
        </Link>
      </Button>
    </Center>
  );
}
