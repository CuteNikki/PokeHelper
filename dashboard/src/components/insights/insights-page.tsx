'use client';

import type { ApiErrorCode, InsightsAnswer, InsightsRange, ServerAnswer, UsageRank } from 'bot/api';
import { useTranslations } from 'next-intl';

import { findInsights } from '@/app/dashboard/[serverId]/insights/actions';
import { RankList } from '@/components/insights/rank-list';
import { RangePicker, UsageView } from '@/components/insights/usage-view';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';
import { METRICS } from '@/lib/insights';

/** As wide as the lists need two columns side by side. */
export const INSIGHTS_PAGE = 'mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 md:py-8';

/** A slash command with its slash. Context menus, like `Giveaway`, are named like Discord shows them, with capitals, and have none. */
export const commandLabel = (name: string) => (name === name.toLowerCase() ? `/${name}` : name);

/** A feature's name, from what its buttons, menus and popups are counted by, or the name as it is for one the page doesn't know. */
export function useFeatureName() {
  const t = useTranslations('insights.features');
  type Feature = Parameters<typeof t>[0];
  return (name: string) => (t.has(name as Feature) ? t(name as Feature) : name);
}

interface InsightsListsProps {
  answer: InsightsAnswer;
  /** A channel's name, or null for one that's gone. */
  channelName: (channelId: string) => string | null;
}

/** What and who was used most over the range: commands, features, members and channels. */
export function InsightsLists({ answer, channelName }: InsightsListsProps) {
  const t = useTranslations('insights');
  const featureName = useFeatureName();
  const nameOf = (rank: UsageRank) => answer.people.find((person) => person.id === rank.name)?.name ?? t('unknownMember');
  return (
    <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
      <Section title={t('lists.commands')}>
        <RankList ranks={answer.commands} labelOf={(rank) => commandLabel(rank.name)} empty={t('lists.none')} />
      </Section>
      <Section title={t('lists.features')} hint={t('lists.featuresHint')}>
        <RankList ranks={answer.features} labelOf={(rank) => featureName(rank.name)} empty={t('lists.none')} />
      </Section>
      <Section title={t('lists.members')} hint={t('lists.membersHint')}>
        <RankList ranks={answer.members} labelOf={nameOf} empty={t('lists.none')} />
      </Section>
      <Section title={t('lists.channels')} hint={t('lists.channelsHint')}>
        <RankList
          ranks={answer.channels}
          labelOf={(rank) => (channelName(rank.name) ? `#${channelName(rank.name)}` : t('deletedChannel'))}
          empty={t('lists.none')}
        />
      </Section>
    </div>
  );
}

interface InsightsPageProps {
  server: ServerAnswer;
  insights: InsightsAnswer;
}

/** How much a server used the bot, and what and who most. */
export function InsightsPage({ server, insights }: InsightsPageProps) {
  const t = useTranslations('insights');
  const channelName = (channelId: string) => server.channels.find((channel) => channel.id === channelId)?.name ?? null;
  const load = (range: InsightsRange): Promise<{ answer: InsightsAnswer } | { error: ApiErrorCode }> => findInsights(server.id, range);
  return (
    <>
      <PageHeader title={t('title')} />
      <div className={INSIGHTS_PAGE}>
        <UsageView answer={insights} load={load} lists={(answer) => <InsightsLists answer={answer} channelName={channelName} />} />
      </div>
    </>
  );
}

/** The range, the tiles and the chart while they load, laid out like the page. */
export function UsageViewSkeleton({ lists }: { lists: { title: string; hint?: string; wide?: boolean }[] }) {
  const t = useTranslations('insights');
  const list = (
    <div className='grid gap-3'>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className='grid gap-1.5'>
          <div className='flex h-5 items-center justify-between'>
            <Skeleton className='h-4 w-32' />
            <Skeleton className='h-4 w-8' />
          </div>
          <Skeleton className='h-1.5 rounded-full' />
        </div>
      ))}
    </div>
  );
  return (
    <div aria-busy className='grid grid-cols-1 gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <RangePicker disabled />
        <p className='min-h-[2lh] text-sm sm:min-h-[1lh]' />
      </div>
      <Section title={t('activity')} hint={t('activityHint')}>
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
          {METRICS.map((key) => (
            <div key={key} className='grid gap-1 rounded-xl border p-3'>
              <span className='text-sm text-muted-foreground'>{t(`metrics.${key}.label`)}</span>
              <div className='flex h-8 items-center'>
                <Skeleton className='h-6 w-16' />
              </div>
              <span className='min-h-[1lh] text-xs' />
            </div>
          ))}
        </div>
        <div>
          <div className='min-h-[2lh] text-sm sm:min-h-[1lh]' />
          <Skeleton className='mt-4 h-40 rounded-lg' />
          <div className='mt-2 min-h-[1lh] text-xs' />
        </div>
      </Section>
      <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
        {lists.map(({ title, hint, wide }) => (
          <Section key={title} title={title} hint={hint} className={wide ? 'md:col-span-2' : undefined}>
            {list}
          </Section>
        ))}
      </div>
    </div>
  );
}

/** The server's insights while they load. */
export function InsightsSkeletonBody() {
  const t = useTranslations('insights');
  return (
    <UsageViewSkeleton
      lists={[
        { title: t('lists.commands') },
        { title: t('lists.features'), hint: t('lists.featuresHint') },
        { title: t('lists.members'), hint: t('lists.membersHint') },
        { title: t('lists.channels'), hint: t('lists.channelsHint') },
      ]}
    />
  );
}

export function InsightsSkeleton() {
  const t = useTranslations('insights');
  return (
    <>
      <PageHeader title={t('title')} />
      <div className={INSIGHTS_PAGE}>
        <InsightsSkeletonBody />
      </div>
    </>
  );
}
