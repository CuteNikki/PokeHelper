import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { SiteHeader } from '@/components/site/header';
import { CONTENT_ID } from '@/components/skip-link';

/** A page with only a few words on it: logging in, or something that isn't there. The mascot looks over the top of them. */
export function Center({ title, account, children }: { title: string; account?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className='flex min-h-svh flex-col'>
      <SiteHeader account={account} />
      {/* Up to the top, under the header, which lets it through */}
      <main id={CONTENT_ID} tabIndex={-1} className='canvas relative isolate -mt-14 grid flex-1 place-items-center px-4 pt-48 pb-24 outline-none'>
        <Landscape />
        <div className='relative w-full max-w-md reveal-load'>
          <PeekingMascot className='absolute right-1/2 bottom-full translate-x-1/2' />
          <div className='off-canvas flex flex-col items-center gap-5 rounded-3xl border bg-card p-8 text-center text-balance text-card-foreground shadow-2xl shadow-primary/10 sm:p-10 dark:shadow-black/40'>
            <h1 className='font-heading text-3xl font-black tracking-tight sm:text-4xl'>{title}</h1>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
