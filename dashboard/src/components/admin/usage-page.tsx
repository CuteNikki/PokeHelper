'use client';

import type { AdminUsageAnswer, ApiErrorCode, InsightsRange } from 'bot/api';
import { useTranslations } from 'next-intl';

import { findAdminUsage } from '@/app/dashboard/admin/actions';
import { commandLabel, INSIGHTS_PAGE, useFeatureName, UsageViewSkeleton } from '@/components/insights/insights-page';
import { RankList } from '@/components/insights/rank-list';
import { UsageView } from '@/components/insights/usage-view';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/settings/section';
import { useLeaving } from '@/components/unsaved-provider';
import { adminPath } from '@/lib/pages';
import { DIRECT_MESSAGES } from '@/lib/insights';

/** The servers, commands and features used most on every server together. */
function UsageLists({ answer }: { answer: AdminUsageAnswer }) {
  const t = useTranslations('insights');
  const featureName = useFeatureName();
  const { leaveLink } = useLeaving();
  const serverLabel = (rank: AdminUsageAnswer['servers'][number]) => {
    if (rank.name === DIRECT_MESSAGES) return t('directMessages');
    if (rank.serverName === null) return t('unknownServer');
    return (
      <a href={adminPath(rank.name)} onClick={leaveLink} className='hover:underline'>
        {rank.serverName}
      </a>
    );
  };
  return (
    <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
      <Section title={t('lists.servers')} hint={t('lists.serversHint')} className='md:col-span-2'>
        <RankList ranks={answer.servers} labelOf={serverLabel} empty={t('lists.none')} />
      </Section>
      <Section title={t('lists.commands')}>
        <RankList ranks={answer.commands} labelOf={(rank) => commandLabel(rank.name)} empty={t('lists.none')} />
      </Section>
      <Section title={t('lists.features')} hint={t('lists.featuresHint')}>
        <RankList ranks={answer.features} labelOf={(rank) => featureName(rank.name)} empty={t('lists.none')} />
      </Section>
    </div>
  );
}

/** How much the bot was used on every server together. */
export function AdminUsagePage({ usage }: { usage: AdminUsageAnswer }) {
  const t = useTranslations('admin');
  const load = (range: InsightsRange): Promise<{ answer: AdminUsageAnswer } | { error: ApiErrorCode }> => findAdminUsage(range);
  return (
    <>
      <PageHeader title={t('usage.title')} />
      <div className={INSIGHTS_PAGE}>
        <UsageView answer={usage} load={load} lists={(answer) => <UsageLists answer={answer} />} />
      </div>
    </>
  );
}

export function AdminUsageSkeleton() {
  const t = useTranslations();
  return (
    <>
      <PageHeader title={t('admin.usage.title')} />
      <div className={INSIGHTS_PAGE}>
        <UsageViewSkeleton
          lists={[
            { title: t('insights.lists.servers'), hint: t('insights.lists.serversHint'), wide: true },
            { title: t('insights.lists.commands') },
            { title: t('insights.lists.features'), hint: t('insights.lists.featuresHint') },
          ]}
        />
      </div>
    </>
  );
}
