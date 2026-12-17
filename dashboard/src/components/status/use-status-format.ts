'use client';

import { useFormatter } from 'next-intl';

import { roundUptime } from '@/lib/status-history';

const MINUTES_PER_HOUR = 60;

/** How the status page writes uptime and durations, in the page's language. */
export function useStatusFormat() {
  const format = useFormatter();
  return {
    /** Like 99.93%. */
    percent: (uptime: number) => format.number(roundUptime(uptime), { style: 'percent', maximumFractionDigits: 2 }),
    /** Like 15 minutes, or 2.5 hours from an hour on. */
    duration: (minutes: number) =>
      minutes < MINUTES_PER_HOUR
        ? format.number(minutes, { style: 'unit', unit: 'minute', unitDisplay: 'long' })
        : format.number(minutes / MINUTES_PER_HOUR, { style: 'unit', unit: 'hour', unitDisplay: 'long', maximumFractionDigits: 1 }),
  };
}
