'use client';

import type { AdminServerAnswer, ApiErrorCode, InsightsAnswer, InsightsRange } from 'bot/api';
import { useTranslations } from 'next-intl';

import { findAnyInsights } from '@/app/dashboard/admin/[serverId]/actions';
import { INSIGHTS_PAGE, InsightsLists, InsightsSkeletonBody } from '@/components/insights/insights-page';
import { UsageView } from '@/components/insights/usage-view';
import { PageHeader } from '@/components/page-header';
import { useErrorText } from '@/hooks/use-error-text';
import { METRICS } from '@/lib/insights';
import { adminPath } from '@/lib/pages';

/** A server's insights, the same as its own dashboard shows, for the bot's developers. */
export function AdminInsightsPage({ server, insights }: { server: AdminServerAnswer; insights: InsightsAnswer }) {
  const t = useTranslations('insights');
  const channelName = (channelId: string) => server.channels.find((channel) => channel.id === channelId)?.name ?? null;
  const load = (range: InsightsRange): Promise<{ answer: InsightsAnswer } | { error: ApiErrorCode }> => findAnyInsights(server.id, range);
  return (
    <>
      <PageHeader title={t('title')} back={{ href: adminPath(server.id), label: server.name }} />
      <div className={INSIGHTS_PAGE}>
        <UsageView
          answer={insights}
          metrics={METRICS}
          load={load}
          errorOf={useErrorText()}
          lists={(answer) => <InsightsLists answer={answer} channelName={channelName} />}
        />
      </div>
    </>
  );
}

export function AdminInsightsSkeleton() {
  const t = useTranslations('insights');
  return (
    <>
      <PageHeader title={t('title')} back={{ label: '' }} />
      <div className={INSIGHTS_PAGE}>
        <InsightsSkeletonBody />
      </div>
    </>
  );
}
