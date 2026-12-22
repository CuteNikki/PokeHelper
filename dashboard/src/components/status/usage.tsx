'use client';

import type { PublicInsightsAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';

import { findPublicInsights } from '@/app/(site)/status/actions';
import { BotLists } from '@/components/insights/lists';
import { UsageView } from '@/components/insights/usage-view';

const METRICS = ['commands', 'components'] as const;

/** How much the bot is used on every server together, like a server's insights but without anyone's names. */
export function StatusUsage({ insights }: { insights: PublicInsightsAnswer }) {
  const t = useTranslations('pages.status.usage');
  return (
    <UsageView
      answer={insights}
      metrics={METRICS}
      load={findPublicInsights}
      errorOf={() => t('failed')}
      lists={({ commands, features }) => (
        <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
          <BotLists commands={commands} features={features} />
        </div>
      )}
    />
  );
}
