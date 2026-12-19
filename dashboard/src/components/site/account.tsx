import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { AccountMenu } from '@/components/site/account-menu';
import { MobileMenu } from '@/components/site/mobile-menu';
import { Button } from '@/components/ui/button';
import { getSession } from '@/lib/session';

/** The account in the header: its menu, or logging in. On a phone the avatar opens the site's whole menu instead. */
export async function Account() {
  const session = await getSession();
  if (session)
    return (
      <>
        <AccountMenu user={session.user} className='max-md:hidden' />
        <MobileMenu user={session.user} />
      </>
    );
  const t = await getTranslations('site');
  return (
    <>
      <Button asChild variant='outline'>
        <Link href='/login'>{t('logIn')}</Link>
      </Button>
      <MobileMenu user={null} />
    </>
  );
}
