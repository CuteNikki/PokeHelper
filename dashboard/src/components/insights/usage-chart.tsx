'use client';

import { useTranslations } from 'next-intl';

import { TimeChart } from '@/components/insights/time-chart';
import type { Metric, UsageBase } from '@/lib/insights';

interface UsageChartProps<K extends Metric> {
  answer: Pick<UsageBase<K>, 'stretches' | 'stretch' | 'range'>;
  metric: K;
}

/** One of the counts over a range. */
export function UsageChart<K extends Metric>({ answer, metric }: UsageChartProps<K>) {
  const t = useTranslations('insights');
  // As any of them, which the texts need to be found
  const name: Metric = metric;
  return (
    <TimeChart
      label={t('chart', { metric: t(`metrics.${name}.label`) })}
      starts={answer.stretches.map(({ start }) => start)}
      stretch={answer.stretch}
      values={answer.stretches.map((entry) => entry[metric])}
      valueOf={(count) => t(`metrics.${name}.count`, { count })}
      byClock={answer.range === 'day'}
    />
  );
}
