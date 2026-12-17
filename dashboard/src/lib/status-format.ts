import type { useFormatter } from 'next-intl';

import { roundUptime } from '@/lib/status-history';

const MINUTES_PER_HOUR = 60;

/** How uptime and durations are written, in the language of the formatter. */
export const statusFormat = (format: ReturnType<typeof useFormatter>) => ({
  /** Like 99.93%. */
  percent: (uptime: number) => format.number(roundUptime(uptime), { style: 'percent', maximumFractionDigits: 2 }),
  /** Like 15 minutes, or 2.5 hours from an hour on. */
  duration: (minutes: number) =>
    minutes < MINUTES_PER_HOUR
      ? format.number(minutes, { style: 'unit', unit: 'minute', unitDisplay: 'long' })
      : format.number(minutes / MINUTES_PER_HOUR, { style: 'unit', unit: 'hour', unitDisplay: 'long', maximumFractionDigits: 1 }),
});
