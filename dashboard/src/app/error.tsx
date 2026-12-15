'use client';

import { Center } from '@/components/center';
import { Button } from '@/components/ui/button';

/** Mostly the bot restarting, which every page needs. The server's log says what it was. */
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <Center title="That didn't load">
      <p className='text-muted-foreground'>The bot may be restarting, or Discord has trouble. Nothing you saved is lost.</p>
      <Button className='h-11 rounded-xl px-6 text-base' onClick={() => retry()}>
        Try again
      </Button>
    </Center>
  );
}
