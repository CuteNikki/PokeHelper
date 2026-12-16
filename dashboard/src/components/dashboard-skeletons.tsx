import { useTranslations } from 'next-intl';

import { FeatureCard } from '@/components/feature-card';
import { PageHeader } from '@/components/page-header';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { Skeleton } from '@/components/ui/skeleton';
import { FEATURE_GROUPS } from '@/lib/pages';

/*
 * What the dashboard's pages look like while they load: the same frames, with skeletons where the server's details and
 * the bot's answers go, so nothing moves when they come.
 */

/** The server list, by the page's own layout: the cards' sizes come from the icon and the two lines of text. */
export function ServerListSkeleton({ cards }: { cards: number }) {
  const t = useTranslations('site');
  return (
    <div className='relative isolate' aria-busy>
      <div className='absolute inset-x-0 -top-14 -z-10 h-112'>
        <Landscape />
      </div>
      <div className='shell py-14 sm:py-20'>
        <h1 className='font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t('servers')}</h1>
        <div className='mt-2 flex h-7 items-center'>
          <Skeleton className='h-5 w-64 max-w-full' />
        </div>
        <ul className='mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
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
      </div>
    </div>
  );
}

/** A server's overview: its banner, then the features' cards, which only wait for whether they're used. */
export function OverviewSkeleton() {
  const t = useTranslations('dashboard');
  return (
    <>
      <PageHeader title={t('overview')} />
      <div className='mx-auto w-full max-w-5xl p-4 md:py-8' aria-busy>
        <div className='relative isolate flex items-center gap-5 rounded-3xl border p-6 sm:min-h-44 sm:p-8 sm:pr-48'>
          <Landscape banner />
          <Skeleton className='size-16 shrink-0 rounded-2xl sm:size-20' />
          <div className='grid flex-1'>
            <span className='flex h-7.5 items-center sm:h-11.25'>
              <Skeleton className='h-6 w-1/2 sm:h-8' />
            </span>
            <span className='mt-1 flex h-6 items-center'>
              <Skeleton className='h-4 w-2/3' />
            </span>
          </div>
          <PeekingMascot className='absolute right-10 bottom-0 max-sm:hidden' />
        </div>
        {FEATURE_GROUPS.map((group) => (
          <section key={group.label} className='mt-10'>
            <h3 className='font-heading text-2xl font-extrabold'>{t(`groups.${group.label}`)}</h3>
            <ul className='mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3'>
              {group.pages.map((page) => (
                <li key={page.feature}>
                  <FeatureCard page={page} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/** How many settings rows to hint at under the welcome page's tabs. */
const WELCOME_ROWS = 4;

/** The welcome page: its tabs and settings rows. A rough frame, since the page is still being rebuilt. */
export function WelcomeSkeleton() {
  const t = useTranslations();
  return (
    <>
      <PageHeader title={t('guides.welcome.title')} />
      <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8' aria-busy>
        <Skeleton className='h-9 w-72 max-w-full rounded-lg' />
        <div className='flex flex-col gap-7'>
          {Array.from({ length: WELCOME_ROWS }, (_, index) => (
            <div key={index} className='flex items-center justify-between gap-4'>
              <Skeleton className='h-4 w-40' />
              <Skeleton className='h-9 w-48 rounded-md' />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
