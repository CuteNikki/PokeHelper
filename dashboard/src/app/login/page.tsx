import type { Metadata } from 'next';

import { Center } from '@/components/center';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Log in' };

const ERRORS: Record<string, string> = {
  failed: "That didn't work. Please try again.",
  expired: 'Your login ran out. Please log in again.',
};

export default async function Page({ searchParams }: PageProps<'/login'>) {
  const { error, returnTo } = await searchParams;
  const problem = typeof error === 'string' ? ERRORS[error] : undefined;
  const query = typeof returnTo === 'string' ? `?${new URLSearchParams({ returnTo })}` : '';

  return (
    <Center title='Log in'>
      <p className='text-muted-foreground'>Log in with Discord to change the bot&apos;s settings on the servers you manage.</p>
      {problem && (
        <p role='alert' className='text-sm text-destructive'>
          {problem}
        </p>
      )}
      <Button asChild className='h-11 rounded-xl px-6 text-base'>
        <a href={`/api/auth/login${query}`}>Log in with Discord</a>
      </Button>
      <p className='text-xs text-muted-foreground'>It only sees your name, your picture and which servers you&apos;re on.</p>
    </Center>
  );
}
