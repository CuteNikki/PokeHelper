'use client';

import type { StatusStretch } from 'bot/api';
import { useFormatter, useTranslations } from 'next-intl';
import type { PointerEvent } from 'react';

import { useScrub } from '@/components/status/use-scrub';
import { useStatusFormat } from '@/components/status/use-status-format';
import { useHydrated } from '@/hooks/use-hydrated';
import { pingOf } from '@/lib/status-history';

/** The chart's drawing size. It's stretched to fit, with its lines kept as thick as they are. */
const WIDTH = 1000;
const HEIGHT = 100;
/** The top of the chart is a round number of milliseconds, at least this many, so a calm day doesn't look rough. */
const LEAST_TOP = 100;
const TOP_STEP = 50;
const HOURS = 24;
const HOUR = 60 * 60 * 1000;

/** The stretches it was online in, one after the other, each drawn as a line of its own, so time offline is a gap. */
function runsOf(recent: StatusStretch[]) {
  const runs: { index: number; ping: number }[][] = [];
  let run: { index: number; ping: number }[] = [];
  recent.forEach((stretch, index) => {
    if (stretch.ping !== null && stretch.online > 0) run.push({ index, ping: stretch.ping });
    else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  });
  if (run.length > 0) runs.push(run);
  return runs;
}

/** The ping over the last day as a line, with a gap where the bot was offline, and its average and highest. */
export function PingHistory({ recent }: { recent: StatusStretch[] }) {
  const t = useTranslations('pages.status');
  const format = useFormatter();
  const { duration } = useStatusFormat();
  // The times are the visitor's own, which the server doesn't know
  const hydrated = useHydrated();
  const ping = pingOf(recent);
  const top = Math.max(LEAST_TOP, Math.ceil((ping?.highest ?? 0) / TOP_STEP) * TOP_STEP);
  const step = WIDTH / recent.length;
  const xOf = (index: number) => (index + 0.5) * step;
  const yOf = (ms: number) => HEIGHT - (Math.min(ms, top) / top) * HEIGHT;
  const runs = runsOf(recent);
  const stretchLength = (HOURS * HOUR) / recent.length;

  const describe = (index: number) => {
    const stretch = recent[index];
    const start = new Date(stretch.start);
    const end = new Date(start.getTime() + stretchLength);
    const time = hydrated
      ? format.dateTimeRange(start, end, { hour: 'numeric', minute: 'numeric', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
      : '';
    const offline = stretch.tracked - stretch.online;
    if (stretch.tracked === 0) return [time, t('history.noData')];
    if (stretch.online === 0) return [time, t('history.offline')];
    return [
      time,
      stretch.ping === null ? t('pingUnknown') : t('pingValue', { ms: stretch.ping }),
      offline > 0 && t('history.offlineFor', { duration: duration(offline) }),
    ].filter((part) => typeof part === 'string');
  };

  const indexAt = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.floor(((event.clientX - box.left) / box.width) * recent.length);
  };
  const { shown, picking, props } = useScrub({ count: recent.length, firstShown: () => 0, indexAt, label: (index) => describe(index).join(', ') });
  const [time, ...about] = describe(shown);
  const picked = recent[shown];

  const facts = [
    { label: t('history.average'), value: ping && t('pingValue', { ms: ping.average }) },
    { label: t('history.highest'), value: ping && t('pingValue', { ms: ping.highest }) },
  ];

  return (
    <>
      <dl className='mt-5 grid gap-4 sm:grid-cols-3'>
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt className='text-sm text-muted-foreground'>{label}</dt>
            <dd className='mt-1 font-medium tabular-nums'>{value ?? t('history.noData')}</dd>
          </div>
        ))}
      </dl>
      <p aria-hidden className='mt-6 min-h-[2lh] text-sm sm:min-h-[1lh]'>
        <span className='font-medium tabular-nums'>{time}</span>
        <span className='text-muted-foreground'>{about.map((part, index) => (index === 0 && !time ? part : ` · ${part}`))}</span>
      </p>
      <div className='mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2'>
        <div aria-hidden className='flex h-40 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums'>
          {[top, top / 2, 0].map((ms) => (
            <span key={ms} className='-my-[0.5lh]'>
              {t('pingValue', { ms })}
            </span>
          ))}
        </div>
        <div
          {...props}
          aria-label={t('history.chart', { average: ping ? t('pingValue', { ms: ping.average }) : t('history.noData') })}
          className='relative h-40 flex-1 touch-pan-y rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring'
        >
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio='none' aria-hidden className='size-full overflow-visible'>
            {[0, HEIGHT / 2, HEIGHT].map((y) => (
              <line key={y} x1='0' x2={WIDTH} y1={y} y2={y} vectorEffect='non-scaling-stroke' className='stroke-border' />
            ))}
            {recent.map(
              (stretch, index) =>
                stretch.tracked > 0 &&
                stretch.online === 0 && <rect key={stretch.start} x={index * step} width={step} height={HEIGHT} className='fill-discord-red/15' />,
            )}
            {runs.map((run) => {
              // A lone stretch is a short flat line across it, which a point stretched with the chart couldn't be
              const points =
                run.length === 1
                  ? [
                      { x: run[0].index * step, ping: run[0].ping },
                      { x: (run[0].index + 1) * step, ping: run[0].ping },
                    ]
                  : run.map(({ index, ping }) => ({ x: xOf(index), ping }));
              const line = points.map(({ x, ping }, index) => `${index === 0 ? 'M' : 'L'}${x} ${yOf(ping)}`).join('');
              return (
                <g key={run[0].index}>
                  <path d={`${line}L${points.at(-1)?.x} ${HEIGHT}L${points[0].x} ${HEIGHT}Z`} className='fill-primary/15' />
                  <path d={line} fill='none' strokeWidth='2' strokeLinejoin='round' vectorEffect='non-scaling-stroke' className='stroke-primary' />
                </g>
              );
            })}
          </svg>
          {picking && (
            <>
              <span aria-hidden className='absolute inset-y-0 w-px -translate-x-1/2 bg-foreground/40' style={{ left: `${(xOf(shown) / WIDTH) * 100}%` }} />
              {picked.ping !== null && picked.online > 0 && (
                <span
                  aria-hidden
                  className='absolute size-2.5 -translate-1/2 rounded-full bg-primary ring-2 ring-background'
                  style={{ left: `${(xOf(shown) / WIDTH) * 100}%`, top: `${(yOf(picked.ping) / HEIGHT) * 100}%` }}
                />
              )}
            </>
          )}
        </div>
        <div aria-hidden className='col-start-2 flex justify-between text-xs text-muted-foreground'>
          <span>{t('history.hoursAgo', { count: HOURS })}</span>
          <span className='max-sm:hidden'>{t('history.hoursAgo', { count: HOURS / 2 })}</span>
          <span>{t('history.now')}</span>
        </div>
      </div>
    </>
  );
}
