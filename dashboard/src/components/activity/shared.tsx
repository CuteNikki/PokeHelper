'use client';

import type { ActivityRange, ActivityTime, ActivityTotals, MessageResult, VoiceResult } from 'bot/api';
import { cn } from 'cn';
import { UserRound } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';

import { TimeChart } from '@/components/insights/time-chart';
import { DATE_WIDTH } from '@/components/me/reminder-fields';
import { Section } from '@/components/settings/section';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useHydrated } from '@/hooks/use-hydrated';
import { pickDay, type TimeQuery } from '@/lib/activity';

const RANGES: ActivityRange[] = ['day', 'threeDays', 'week', 'month'];
const METRICS = ['messages', 'counted', 'voice', 'xp'] as const satisfies (keyof ActivityTotals)[];
type Metric = (typeof METRICS)[number];
const MINUTES_PER_HOUR = 60;
/** The longest of the ranges, in milliseconds. */
const LONGEST_RANGE = 30 * 24 * 60 * 60 * 1000;
/** From how many minutes on the chart of time in voice counts in hours. */
const HOURS_FROM = 2 * MINUTES_PER_HOUR;

/** What's under the chart, which always says something, so the page is as long while it loads. */
const NOTE = 'text-xs text-muted-foreground';
/** One of the totals. */
const TILE = 'grid content-start gap-1 rounded-xl border p-3 text-left outline-none';

/** The color of what became of a message or time in voice. */
export const RESULT_COLORS: Record<MessageResult | VoiceResult | 'ignored', string> = {
  counted: 'bg-discord-green',
  cooldown: 'bg-amber-500',
  channel: 'bg-muted-foreground/50',
  role: 'bg-muted-foreground/25',
  ignored: 'bg-muted-foreground/50',
  alone: 'bg-muted-foreground/50',
  deafened: 'bg-muted-foreground/50',
  afk: 'bg-muted-foreground/50',
};

/** Minutes as hours and minutes. */
export function useVoiceTime() {
  const t = useTranslations('activityPage');
  return (minutes: number) =>
    minutes < MINUTES_PER_HOUR ? t('minutes', { minutes }) : t('hours', { hours: Math.floor(minutes / MINUTES_PER_HOUR), minutes: minutes % MINUTES_PER_HOUR });
}

interface TimeToolsProps {
  /** None while the page loads. */
  time?: ActivityTime;
  disabled: boolean;
  onPick?: (time: TimeQuery) => void;
}

/** A range up to now to pick, or any two days. */
export function TimeTools({ time, disabled, onPick }: TimeToolsProps) {
  const t = useTranslations('activityPage');
  // What's in the fields while it's no day yet, as while its year is typed
  const [typed, setTyped] = useState<Partial<Record<'from' | 'to', string>>>({});
  const days = { from: time?.first ?? '', to: time?.last ?? '' };

  function type(key: 'from' | 'to', value: string) {
    const picked = time && pickDay(days, key, value, time.today);
    setTyped(picked ? {} : { [key]: value });
    if (picked) onPick?.(picked);
  }

  return (
    <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-3'>
      <ToggleGroup
        type='single'
        variant='outline'
        size='sm'
        aria-label={t('range')}
        value={time?.range ?? ''}
        disabled={disabled}
        className='flex-wrap'
        onValueChange={(range) => range && onPick?.({ range: range as ActivityRange })}
      >
        {RANGES.map((range) => (
          <ToggleGroupItem key={range} value={range}>
            {t(`ranges.${range}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground max-sm:w-full'>
        {(['from', 'to'] as const).map((key) => (
          // On a small phone they're under each other, as a cut off date can't be read
          <div key={key} className='flex items-center gap-2 max-sm:min-w-38 max-sm:flex-1'>
            {key === 'to' && t('to')}
            <Input
              type='date'
              aria-label={t(`days.${key}`)}
              value={typed[key] ?? days[key]}
              max={time?.today}
              readOnly={!time}
              className={cn(DATE_WIDTH, 'max-sm:w-full max-sm:px-2')}
              onChange={(event) => type(key, event.target.value)}
              onBlur={() => setTyped({})}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The totals of a time, each of which can be shown over it in the chart. */
export function Totals({ time }: { time: ActivityTime }) {
  const t = useTranslations('activityPage');
  const format = useFormatter();
  const hydrated = useHydrated();
  const voiceTime = useVoiceTime();
  const [metric, setMetric] = useState<Metric>('messages');
  const { totals, stretches, stretch } = time;

  const show = (key: Metric, value: number) => (key === 'voice' ? voiceTime(value) : format.number(value));
  const share = totals.messages ? totals.counted / totals.messages : 0;
  const values = stretches.map((entry) => entry[metric]);
  // Hours once there are some, so the numbers on the left stay round
  const perUnit = metric === 'voice' && Math.max(0, ...values) >= HOURS_FROM ? MINUTES_PER_HOUR : 1;
  const tickOf = (tick: number) =>
    metric !== 'voice' ? format.number(tick) : perUnit === 1 ? t('minutes', { minutes: tick }) : t('onlyHours', { hours: format.number(tick) });

  // For every range while the longest one goes back further, so the page doesn't move when another is picked
  const isRecent = time.since !== null && time.since > Math.min(stretches[0].start, Date.parse(time.today) - LONGEST_RANGE);
  const since = isRecent && hydrated ? format.dateTime(time.since!, { dateStyle: 'long', timeZone: 'UTC' }) : null;
  const notes = [time.since === null && t('nothingYet'), since && t('since', { date: since }), since && time.hasEarlierXp && t('earlierXp')].filter(
    (note) => typeof note === 'string',
  );

  return (
    <>
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        {METRICS.map((key) => (
          <button
            key={key}
            type='button'
            aria-pressed={metric === key}
            className={cn(
              TILE,
              'transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring',
              metric === key && 'border-primary bg-muted/40',
            )}
            onClick={() => setMetric(key)}
          >
            <span className='text-sm text-muted-foreground'>{t(`metrics.${key}.label`)}</span>
            <span className='font-heading text-2xl font-extrabold tabular-nums max-sm:text-xl'>{show(key, totals[key])}</span>
            <span className='text-xs text-muted-foreground'>
              {t(`metrics.${key}.hint`, { share: format.number(share, { style: 'percent', maximumFractionDigits: 0 }) })}
            </span>
          </button>
        ))}
      </div>
      <TimeChart
        label={t('chart', { metric: t(`metrics.${metric}.label`) })}
        starts={stretches.map(({ start }) => start)}
        stretch={stretch}
        values={values.map((value) => value / perUnit)}
        valueOf={(value) => t(`metrics.${metric}.count`, { count: Math.round(value * perUnit), time: voiceTime(Math.round(value * perUnit)) })}
        tickOf={tickOf}
        byClock={stretch === 'hour' && time.first === time.last}
        isUpToNow={time.isUpToNow}
      />
      <p className={NOTE}>{notes.join(' ') || t('utc')}</p>
    </>
  );
}

/** About as long as the real share will be. */
const LOADING_SHARE = '50%';

/** The totals and the chart while they load. */
export function TotalsSkeleton() {
  const t = useTranslations('activityPage');
  return (
    <>
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        {METRICS.map((key) => (
          <div key={key} className={TILE}>
            <span className='text-sm text-muted-foreground'>{t(`metrics.${key}.label`)}</span>
            <div className='flex h-7 items-center sm:h-8'>
              <Skeleton className='h-6 w-16' />
            </div>
            {/* Hidden, so it takes as many lines as it will */}
            <span aria-hidden className='invisible text-xs'>
              {t(`metrics.${key}.hint`, { share: LOADING_SHARE })}
            </span>
          </div>
        ))}
      </div>
      <div>
        <div className='min-h-[2lh] text-sm sm:min-h-[1lh]' />
        <Skeleton className='mt-4 h-40 rounded-lg' />
        <div className='mt-2 min-h-[1lh] text-xs' />
      </div>
      <p className={NOTE}>{t('utc')}</p>
    </>
  );
}

const RESULTS: MessageResult[] = ['counted', 'cooldown', 'channel', 'role'];

/** What became of the messages: how many earned XP, and why the others didn't. */
export function Results({ time }: { time?: ActivityTime }) {
  const t = useTranslations('activityPage');
  const format = useFormatter();
  const total = time?.totals.messages ?? 0;
  // Only for messages from before single ones are kept
  const shown = [...RESULTS, ...(time?.results.ignored ? (['ignored'] as const) : [])];
  return (
    <Section title={t('results.title')} hint={t('results.hint')}>
      <div className='grid gap-4'>
        <div aria-hidden className='flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted'>
          {shown.map(
            (key) => time && time.results[key] > 0 && <div key={key} className={cn('basis-0', RESULT_COLORS[key])} style={{ flexGrow: time.results[key] }} />,
          )}
        </div>
        <dl className='grid grid-cols-2 gap-3 text-sm lg:grid-cols-4'>
          {shown.map((key) => (
            <div key={key}>
              <dt className='flex items-center gap-2 text-muted-foreground'>
                <span className={cn('size-2 shrink-0 rounded-full', RESULT_COLORS[key])} />
                {t(`results.${key}`)}
              </dt>
              <dd className='pl-4 tabular-nums'>
                {time ? (
                  <>
                    <span className='font-medium'>{format.number(time.results[key])}</span>
                    <span className='text-muted-foreground'>
                      {` · ${format.number(total ? time.results[key] / total : 0, { style: 'percent', maximumFractionDigits: 0 })}`}
                    </span>
                  </>
                ) : (
                  <span className='flex h-5 items-center'>
                    <Skeleton className='h-4 w-16' />
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}

/** Someone's picture, or a stand-in for those Discord doesn't know anymore. */
export function MemberPicture({ src }: { src?: string }) {
  if (!src) {
    return (
      <span aria-hidden className='flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground'>
        <UserRound className='size-4' />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- Discord makes them small already
  return <img src={src} alt='' loading='lazy' className='size-8 shrink-0 rounded-full' />;
}
