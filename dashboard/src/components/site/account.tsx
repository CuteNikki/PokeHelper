import Link from 'next/link';

import { AccountMenu } from '@/components/site/account-menu';
import { Button } from '@/components/ui/button';
import { getSession } from '@/lib/session';

/** The account in the header: its menu, or logging in. */
export async function Account() {
  const session = await getSession();
  if (session) return <AccountMenu user={session.user} />;
  return (
    <Button asChild variant='outline'>
      <Link href='/login'>Log in</Link>
    </Button>
  );
}
