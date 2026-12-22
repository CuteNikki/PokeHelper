import type { useFormatter } from 'next-intl';

/** A birthday as it's said, like May 1, 2000. It's stored without a time, so it's shown in UTC to not slip to the day before. */
export const birthdayDate = (date: string, format: ReturnType<typeof useFormatter>) =>
  format.dateTime(new Date(`${date}T00:00:00Z`), { dateStyle: 'long', timeZone: 'UTC' });

/** The date and time on the clock in a timezone at a moment, like `2026-12-24` and `18:30`, the way date and time fields take them. */
export function clockAt(time: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? '';
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}

/** The day after a date, by the calendar, as the clocks change on some days and they aren't all 24 hours long. */
export function dayAfter(date: string) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, date.length);
}

/** Whether a date and a time field are filled, as they're empty while what's typed into them isn't a date or time yet. */
export const isClock = (date: string, time: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time);
