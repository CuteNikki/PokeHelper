import { Meadow } from '@/components/scene/meadow';
import { Logo } from '@/components/site/logo';

/** A page with only a few words on it, in the middle of the meadow: logging in, or something that isn't there. */
export function Center({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Meadow mascot='left-1/2 w-44 -translate-x-1/2' className='flex min-h-svh flex-col'>
      <main className='grid flex-1 place-items-center px-4 pt-8 pb-64'>
        <div className='flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border bg-card p-6 text-center text-balance text-card-foreground shadow-2xl'>
          <Logo />
          <h1 className='font-heading text-2xl font-black'>{title}</h1>
          {children}
        </div>
      </main>
    </Meadow>
  );
}
