'use client';

import { useLocale, useNow, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { useTimeZone } from '@/components/local-time';
import { type SearchGroup, SearchSelect } from '@/components/search-select';

/** What none picked counts as, like on the bot. */
export const DEFAULT_TIMEZONE = 'UTC';

/** The ones the browser knows, UTC first. */
const TIMEZONES = [DEFAULT_TIMEZONE, ...Intl.supportedValuesOf('timeZone').filter((timeZone) => timeZone !== DEFAULT_TIMEZONE)];

interface TimezoneSelectProps {
  id: string;
  value: string;
  className?: string;
  onChange: (timezone: string) => void;
}

/** Every timezone, with the time it is there now, and the browser's first, as it's most likely theirs. */
export function TimezoneSelect({ id, value, className, onChange }: TimezoneSelectProps) {
  const t = useTranslations('me.timezone');
  const locale = useLocale();
  const browser = useTimeZone();
  // The time it is in each, which is the time it was opened at, as a minute more or less doesn't matter
  const now = useNow();
  // Some have an older or newer name than the browser lists, like Europe/Kyiv
  const unlisted = TIMEZONES.includes(value) ? null : value;
  const groups = useMemo((): SearchGroup[] => {
    const option = (timeZone: string) => ({
      value: timeZone,
      name: timeZone.replaceAll('_', ' '),
      label: (
        <span className='flex min-w-0 flex-1 items-center justify-between gap-2'>
          <span className='truncate'>{timeZone.replaceAll('_', ' ')}</span>
          {/* That minute can pass between the server and the browser drawing it */}
          <span suppressHydrationWarning className='shrink-0 text-xs text-muted-foreground tabular-nums'>
            {new Intl.DateTimeFormat(locale, { timeZone, timeStyle: 'short' }).format(now)}
          </span>
        </span>
      ),
    });
    return [
      { id: 'browser', title: t('browser'), options: [option(browser)] },
      { id: 'all', title: t('all'), options: [...(unlisted ? [unlisted] : []), ...TIMEZONES].filter((timeZone) => timeZone !== browser).map(option) },
    ];
  }, [browser, locale, now, t, unlisted]);
  return (
    <SearchSelect id={id} value={value} groups={groups} placeholder={t('placeholder')} searchLabel={t('search')} className={className} onChange={onChange} />
  );
}
