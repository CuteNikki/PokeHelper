'use client';

import { useLocale } from 'next-intl';
import { useSyncExternalStore } from 'react';

const never = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A time in the timezone of whoever looks at it, which only their browser knows. */
export function LocalTime({ time, format }: { time: number; format: Intl.DateTimeFormatOptions }) {
  const locale = useLocale();
  const timeZone = useSyncExternalStore(never, browserTimeZone, () => 'UTC');
  return new Intl.DateTimeFormat(locale, { ...format, timeZone }).format(time);
}
