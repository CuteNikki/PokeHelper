import Link from 'next/link';

import { Center } from '@/components/center';
import { Account } from '@/components/site/account';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <Center title='Nothing here' account={<Account />}>
      <p className='text-muted-foreground'>This page doesn&apos;t exist, the bot isn&apos;t on that server, or you aren&apos;t allowed to manage it.</p>
      <Button asChild className='h-11 rounded-xl px-6 text-base'>
        <Link href='/dashboard' prefetch={false}>
          Go to your servers
        </Link>
      </Button>
    </Center>
  );
}
