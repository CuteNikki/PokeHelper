import { useTranslations } from 'next-intl';

import { FEATURE_GRID, FeatureCard } from '@/components/feature-card';
import { PickedList } from '@/components/overview/picked-list';
import { SectionsSkeleton } from '@/components/overview/sections';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { Skeleton } from '@/components/ui/skeleton';
import { cardOf, FEATURE_GROUPS, QUICK_ACTIONS } from '@/lib/pages';

/**
 * A server's overview while it loads: its banner, quick actions and sections, then the features' cards, which only wait for whether they're
 * used. The same but for the server's details and the bot's answers, so nothing moves when they come.
 */
export function OverviewSkeleton() {
  const t = useTranslations('dashboard');
  const tOverview = useTranslations('overview');
  const tGroups = useTranslations('docs.groups');
  return (
    <>
      <PageHeader title={t('overview')} />
      <div className='mx-auto w-full max-w-5xl p-4 md:py-8' aria-busy>
        <div className='canvas relative isolate flex items-center gap-5 rounded-3xl border p-6 sm:min-h-44 sm:p-8 sm:pr-48'>
          <Landscape banner />
          <Skeleton className='size-16 shrink-0 rounded-2xl sm:size-20' />
          <div className='grid flex-1'>
            <span className='flex h-7.5 items-center sm:h-11.25'>
              <Skeleton className='h-6 w-1/2 sm:h-8' />
            </span>
            <span className='mt-1 flex h-6 items-center max-sm:h-12'>
              <Skeleton className='h-4 w-2/3' />
            </span>
          </div>
          <PeekingMascot className='absolute right-10 bottom-0 max-sm:hidden' />
        </div>
        <div className='mt-4 flex flex-wrap gap-2'>
          {QUICK_ACTIONS.map(({ key, icon: Icon }) => (
            <Button key={key} variant='outline' size='sm' disabled>
              <Icon />
              {tOverview(`quick.${key}`)}
            </Button>
          ))}
        </div>
        <div className='mt-6 grid grid-cols-1 gap-6'>
          <PickedList />
          <SectionsSkeleton />
        </div>
        {FEATURE_GROUPS.map((group) => (
          <section key={group.label} className='@container mt-10'>
            <h3 className='font-heading text-2xl font-extrabold'>{tGroups(group.label)}</h3>
            <ul className={FEATURE_GRID}>
              {group.pages.map((page) => (
                <li key={cardOf(page)}>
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
