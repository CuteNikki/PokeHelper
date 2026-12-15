'use client';

import { useLocale } from 'next-intl';
import { useSyncExternalStore } from 'react';

const never = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The time zone of whoever looks at the page, which only their browser knows: UTC until then. */
export const useTimeZone = () => useSyncExternalStore(never, browserTimeZone, () => 'UTC');

/** A time in the timezone of whoever looks at it. */
export function LocalTime({ time, format }: { time: number; format: Intl.DateTimeFormatOptions }) {
  const locale = useLocale();
  const timeZone = useTimeZone();
  return new Intl.DateTimeFormat(locale, { ...format, timeZone }).format(time);
}
