'use client';

import type { StatusStretch } from 'bot/api';
import { cn } from 'cn';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef, type PointerEvent } from 'react';

import { useScrub } from '@/components/status/use-scrub';
import { useStatusFormat } from '@/components/status/use-status-format';
import { levelOf, pingOf, uptimeOf, type DayLevel } from '@/lib/status-history';

/** How many days narrow screens show, the latest ones, where all of them would be too thin to point at. */
const NARROW_DAYS = 30;
const MONTH_DAYS = 30;

const COLORS: Record<DayLevel, string> = {
  up: 'bg-discord-green',
  short: 'bg-amber-600 dark:bg-amber-500',
  long: 'bg-discord-red',
  none: 'bg-muted-foreground/20',
};

/** A bar for each day, colored by how much of it the bot was online, with the uptime over the last day, month and all of them. */
export function UptimeHistory({ days, recent }: { days: StatusStretch[]; recent: StatusStretch[] }) {
  const t = useTranslations('pages.status.history');
  const format = useFormatter();
  const { percent, duration } = useStatusFormat();
  const bars = useRef<HTMLOListElement>(null);
  // Narrow screens leave out the days before the last ones
  const shownBars = () => [...(bars.current?.children ?? [])].filter((bar) => bar.getClientRects().length > 0);
  const firstShown = () => days.length - shownBars().length;

  const describe = (index: number) => {
    const day = days[index];
    const date = format.dateTime(new Date(day.start), { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
    const uptime = uptimeOf([day]);
    if (uptime === null) return [date, t('noData')];
    const ping = pingOf([day]);
    const offline = day.tracked - day.online;
    return [
      date,
      t('online', { percent: percent(uptime) }),
      offline > 0 && t('offlineFor', { duration: duration(offline) }),
      ping && t('pingAverage', { ms: ping.average }),
    ].filter((part) => typeof part === 'string');
  };

  const indexAt = (event: PointerEvent<HTMLElement>) => {
    const shown = shownBars();
    const at = shown.findIndex((bar) => event.clientX < bar.getBoundingClientRect().right);
    return days.length - shown.length + (at === -1 ? shown.length - 1 : at);
  };
  const { shown, picking, props } = useScrub({ count: days.length, firstShown, indexAt, label: (index) => describe(index).join(', ') });

  const facts = [
    { label: t('last24'), uptime: uptimeOf(recent) },
    { label: t('last30'), uptime: uptimeOf(days.slice(-MONTH_DAYS)) },
    { label: t('last90'), uptime: uptimeOf(days) },
  ];
  const [date, ...about] = describe(shown);

  return (
    <>
      <dl className='mt-5 grid gap-4 sm:grid-cols-3'>
        {facts.map(({ label, uptime }) => (
          <div key={label}>
            <dt className='text-sm text-muted-foreground'>{label}</dt>
            <dd className='mt-1 font-medium tabular-nums'>{uptime === null ? t('noData') : percent(uptime)}</dd>
          </div>
        ))}
      </dl>
      {/* Room for two lines on narrow screens, so what it says never moves the bars */}
      <p aria-hidden className='mt-6 min-h-[2lh] text-sm sm:min-h-[1lh]'>
        <span className='font-medium'>{date}</span>
        <span className='text-muted-foreground'>{about.map((part) => ` · ${part}`)}</span>
      </p>
      <div {...props} aria-label={t('days')} className='mt-2 touch-pan-y rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring'>
        <ol ref={bars} aria-hidden className='flex h-10 items-center gap-0.5'>
          {days.map((day, index) => (
            <li
              key={day.start}
              className={cn(
                'flex-1 rounded-[2px] transition-[height]',
                COLORS[levelOf(day)],
                picking && index === shown ? 'h-full' : 'h-8',
                index < days.length - NARROW_DAYS && 'max-sm:hidden',
              )}
            />
          ))}
        </ol>
      </div>
      <div aria-hidden className='mt-2 flex justify-between text-xs text-muted-foreground'>
        <span className='max-sm:hidden'>{t('daysAgo', { count: days.length - 1 })}</span>
        <span className='sm:hidden'>{t('daysAgo', { count: NARROW_DAYS - 1 })}</span>
        <span>{t('today')}</span>
      </div>
      <ul className='mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground'>
        {(Object.keys(COLORS) as DayLevel[]).map((level) => (
          <li key={level} className='flex items-center gap-1.5'>
            <span aria-hidden className={cn('size-2.5 rounded-[2px]', COLORS[level])} />
            {t(`levels.${level}`)}
          </li>
        ))}
      </ul>
    </>
  );
}
