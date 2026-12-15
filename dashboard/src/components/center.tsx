import { Landscape } from '@/components/scene/landscape';
import { LivelyMascot } from '@/components/scene/lively-mascot';
import { SiteHeader } from '@/components/site/header';

/** A page with only a few words on it: logging in, or something that isn't there. The mascot looks over the top of them. */
export function Center({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className='flex min-h-svh flex-col'>
      <SiteHeader />
      {/* Up to the top, under the header, which lets it through */}
      <main className='relative isolate -mt-14 grid flex-1 place-items-center px-4 pt-48 pb-24'>
        <Landscape />
        <div className='relative w-full max-w-md reveal-load'>
          {/* Cut off where the card starts, so it comes up from behind it */}
          <div className='absolute bottom-full left-1/2 h-32 w-32 -translate-x-1/2 overflow-hidden'>
            <LivelyMascot className='absolute top-4 w-full animate-peek cursor-pointer motion-reduce:animate-none' />
          </div>
          <div className='flex flex-col items-center gap-5 rounded-3xl border bg-card p-8 text-center text-balance text-card-foreground shadow-2xl shadow-primary/10 sm:p-10 dark:shadow-black/40'>
            <h1 className='font-heading text-3xl font-black tracking-tight sm:text-4xl'>{title}</h1>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
