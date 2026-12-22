'use client';

import type { UsageRank } from 'bot/api';
import { useTranslations } from 'next-intl';

import { commandLabel, useFeatureName } from '@/components/insights/names';
import { RankList } from '@/components/insights/rank-list';
import { Section } from '@/components/settings/section';

/** The commands and features used most, which every kind of insights has. */
export function BotLists({ commands, features }: { commands: UsageRank[]; features: UsageRank[] }) {
  const t = useTranslations('insights.lists');
  const featureName = useFeatureName();
  return (
    <>
      <Section title={t('commands')}>
        <RankList ranks={commands} labelOf={(rank) => commandLabel(rank.name)} empty={t('none')} />
      </Section>
      <Section title={t('features')} hint={t('featuresHint')}>
        <RankList ranks={features} labelOf={(rank) => featureName(rank.name)} empty={t('none')} />
      </Section>
    </>
  );
}
