'use client';

import { useFormatter, useTranslations } from 'next-intl';
import type { PointerEvent } from 'react';

import { useTimeZone } from '@/components/local-time';
import { useScrub } from '@/components/status/use-scrub';
import { useHydrated } from '@/hooks/use-hydrated';
import { type Metric, niceTop, STRETCH_LENGTHS, type UsageBase } from '@/lib/insights';

/** The chart's drawing size. It's stretched to fit, with its lines kept as thick as they are. */
const WIDTH = 1000;
const HEIGHT = 100;

interface UsageChartProps<K extends Metric> {
  answer: Pick<UsageBase<K>, 'stretches' | 'stretch' | 'range'>;
  metric: K;
}

/** One count over a range as a filled line, with a line under it that tells about the hour or day pointed at. */
export function UsageChart<K extends Metric>({ answer, metric }: UsageChartProps<K>) {
  const t = useTranslations('insights');
  const format = useFormatter();
  const timeZone = useTimeZone();
  // The times are the visitor's own, which the server doesn't know
  const hydrated = useHydrated();
  const { stretches, stretch } = answer;
  const length = STRETCH_LENGTHS[stretch];
  const values = stretches.map((entry) => entry[metric]);
  const top = niceTop(Math.max(0, ...values));
  const step = WIDTH / stretches.length;
  const xOf = (index: number) => (index + 0.5) * step;
  const yOf = (value: number) => HEIGHT - (value / top) * HEIGHT;

  // As any of them, which the texts need to be found
  const name: Metric = metric;
  const timeOf = (index: number) => {
    if (!hydrated) return '';
    const start = new Date(stretches[index].start);
    return stretch === 'hour'
      ? format.dateTimeRange(start, new Date(start.getTime() + length), { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', timeZone })
      : format.dateTime(start, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  };
  const describe = (index: number) => [timeOf(index), t(`metrics.${name}.count`, { count: values[index] })];

  const indexAt = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.floor(((event.clientX - box.left) / box.width) * stretches.length);
  };
  const { shown, picking, props } = useScrub({
    count: stretches.length,
    firstShown: () => 0,
    indexAt,
    label: (index) => describe(index).filter(Boolean).join(', '),
  });
  const [time, value] = describe(shown);

  // A single point can't be a line, so it's drawn across its whole stretch
  const points = stretches.length === 1 ? [0, WIDTH].map((x) => ({ x, value: values[0] })) : values.map((entry, index) => ({ x: xOf(index), value: entry }));
  const line = points.map(({ x, value: entry }, index) => `${index === 0 ? 'M' : 'L'}${x} ${yOf(entry)}`).join('');
  const axisTime = (index: number) => {
    if (!hydrated) return '';
    const start = new Date(stretches[index].start);
    return answer.range === 'day'
      ? format.dateTime(start, { hour: 'numeric', minute: 'numeric', timeZone })
      : format.dateTime(start, { month: 'short', day: 'numeric', timeZone: stretch === 'day' ? 'UTC' : timeZone });
  };

  return (
    <div>
      <p aria-hidden className='min-h-[2lh] text-sm sm:min-h-[1lh]'>
        <span className='font-medium tabular-nums'>{time}</span>
        <span className='text-muted-foreground'>{time ? ` · ${value}` : value}</span>
      </p>
      <div className='mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2'>
        <div aria-hidden className='flex h-40 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums'>
          {[top, top / 2, 0].map((tick) => (
            <span key={tick} className='-my-[0.5lh]'>
              {format.number(tick)}
            </span>
          ))}
        </div>
        <div
          {...props}
          aria-label={t('chart', { metric: t(`metrics.${name}.label`) })}
          className='relative h-40 flex-1 touch-pan-y rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring'
        >
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio='none' aria-hidden className='size-full overflow-visible'>
            {[0, HEIGHT / 2, HEIGHT].map((y) => (
              <line key={y} x1='0' x2={WIDTH} y1={y} y2={y} vectorEffect='non-scaling-stroke' className='stroke-border' />
            ))}
            <path d={`${line}L${points.at(-1)?.x} ${HEIGHT}L${points[0].x} ${HEIGHT}Z`} className='fill-primary/15' />
            <path d={line} fill='none' strokeWidth='2' strokeLinejoin='round' vectorEffect='non-scaling-stroke' className='stroke-primary' />
          </svg>
          {picking && (
            <>
              <span aria-hidden className='absolute inset-y-0 w-px -translate-x-1/2 bg-foreground/40' style={{ left: `${(xOf(shown) / WIDTH) * 100}%` }} />
              <span
                aria-hidden
                className='absolute size-2.5 -translate-1/2 rounded-full bg-primary ring-2 ring-background'
                style={{ left: `${(xOf(shown) / WIDTH) * 100}%`, top: `${(yOf(values[shown]) / HEIGHT) * 100}%` }}
              />
            </>
          )}
        </div>
        <div aria-hidden className='col-start-2 flex min-h-[1lh] justify-between text-xs text-muted-foreground'>
          <span>{axisTime(0)}</span>
          <span className='max-sm:hidden'>{axisTime(Math.floor(stretches.length / 2))}</span>
          <span>{t('now')}</span>
        </div>
      </div>
    </div>
  );
}
