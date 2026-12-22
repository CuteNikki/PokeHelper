'use client';

import type { ApiErrorCode, InsightsRange } from 'bot/api';
import { cn } from 'cn';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { UsageChart } from '@/components/insights/usage-chart';
import { Section } from '@/components/settings/section';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useHydrated } from '@/hooks/use-hydrated';
import { changeOf, type Metric, type UsageBase } from '@/lib/insights';

const RANGES: InsightsRange[] = ['day', 'week', 'month', 'quarter', 'year'];

/** The ranges to pick from. While the page loads, they're there but can't be picked yet. */
export function RangePicker({ value, disabled, onPick }: { value?: InsightsRange; disabled?: boolean; onPick?: (range: InsightsRange) => void }) {
  const t = useTranslations('insights');
  return (
    <ToggleGroup
      type='single'
      variant='outline'
      size='sm'
      aria-label={t('range')}
      value={value ?? ''}
      disabled={disabled}
      className='flex-wrap'
      onValueChange={(picked) => picked && picked !== value && onPick?.(picked as InsightsRange)}
    >
      {RANGES.map((range) => (
        <ToggleGroupItem key={range} value={range}>
          {t(`ranges.${range}`)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

interface UsageViewProps<K extends Metric, T extends UsageBase<K>> {
  answer: T;
  /** The counts it has, in the order they're shown. */
  metrics: readonly K[];
  load: (range: InsightsRange) => Promise<{ answer: T } | { error: ApiErrorCode }>;
  /** What to say when another range couldn't be loaded. */
  errorOf: (error: ApiErrorCode) => string;
  /** What's listed under the chart, like the commands used most, for the range shown. */
  lists: (answer: T) => React.ReactNode;
}

/** A range to pick, the totals of it, each of which can be shown over time in the chart, and lists under it. */
export function UsageView<K extends Metric, T extends UsageBase<K>>({ answer: first, metrics, load, errorOf, lists }: UsageViewProps<K, T>) {
  const t = useTranslations('insights');
  const format = useFormatter();
  const hydrated = useHydrated();
  const [answer, setAnswer] = useState(first);
  const [metric, setMetric] = useState(metrics[0]);
  const [isLoading, startLoading] = useTransition();

  function pickRange(range: InsightsRange) {
    startLoading(async () => {
      const result = await load(range).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(errorOf(result.error));
        return;
      }
      setAnswer(result.answer);
    });
  }

  const rangeStart = answer.stretches[0].start;
  const note =
    answer.since === null
      ? t('nothingYet')
      : answer.since > rangeStart && hydrated
        ? t('countedSince', { date: format.dateTime(answer.since, { dateStyle: 'long', timeZone: 'UTC' }) })
        : null;

  return (
    <div aria-busy={isLoading} className={cn('grid grid-cols-1 gap-6 transition-opacity', isLoading && 'opacity-60')}>
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <RangePicker value={answer.range} disabled={isLoading} onPick={pickRange} />
        <p className='min-h-[2lh] text-sm text-muted-foreground sm:min-h-[1lh]'>{note}</p>
      </div>

      <Section title={t('activity')} hint={t('activityHint')}>
        {/* Two are under each other where millions wouldn't fit side by side */}
        <div className={cn('grid gap-3', metrics.length > 2 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : 'grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]')}>
          {metrics.map((key) => {
            // As any of them, which the texts need to be found
            const name: Metric = key;
            const change = changeOf(answer, key);
            const Arrow = change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;
            return (
              <button
                key={key}
                type='button'
                aria-pressed={metric === key}
                className={cn(
                  'grid gap-1 rounded-xl border p-3 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring',
                  metric === key && 'border-primary bg-muted/40',
                )}
                onClick={() => setMetric(key)}
              >
                <span className='text-sm text-muted-foreground'>{t(`metrics.${name}.label`)}</span>
                <span className='font-heading text-2xl font-extrabold tabular-nums'>{format.number(answer.totals[key])}</span>
                <span className='flex min-h-[1lh] items-center gap-1 text-xs text-muted-foreground tabular-nums'>
                  {change !== null && (
                    <>
                      <Arrow aria-hidden className='size-3.5' />
                      {t('change', {
                        change: format.number(Math.abs(change), { style: 'percent', maximumFractionDigits: 0 }),
                        direction: change < 0 ? 'down' : 'up',
                      })}
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <UsageChart answer={answer} metric={metric} />
      </Section>

      {lists(answer)}
    </div>
  );
}
