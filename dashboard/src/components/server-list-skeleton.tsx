import { useTranslations } from 'next-intl';

import { Hero } from '@/components/scene/hero';
import { Skeleton } from '@/components/ui/skeleton';

/** The server list while it loads, by the page's own layout: the cards' sizes come from the icon and the two lines of text. */
export function ServerListSkeleton({ cards }: { cards: number }) {
  const t = useTranslations('site');
  return (
    <div aria-busy>
      <Hero
        raised
        heading={
          <>
            <h1 className='font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t('servers')}</h1>
            <div className='mt-2 flex h-7 items-center'>
              <Skeleton className='h-5 w-64 max-w-full' />
            </div>
          </>
        }
      >
        <ul className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
          {Array.from({ length: cards }, (_, index) => (
            <li key={index} className='flex items-center gap-4 rounded-2xl border bg-card p-5'>
              <Skeleton className='size-14 shrink-0 rounded-xl' />
              <span className='grid flex-1'>
                <span className='flex h-7 items-center'>
                  <Skeleton className='h-5 w-2/3' />
                </span>
                <span className='flex h-5 items-center'>
                  <Skeleton className='h-3.5 w-1/3' />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Hero>
    </div>
  );
}
