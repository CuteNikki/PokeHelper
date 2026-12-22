import type { ActivityRange, ActivityTime } from 'bot/api';

/** The page about what members did, under the server's. */
export const ACTIVITY_PATH = 'leveling/activity';

/** A range up to now, or from one day through another, written like `2026-12-22`. */
export type TimeQuery = { range: ActivityRange } | { from: string; to: string };

/** The time an answer is about, to ask for more of it. */
export const timeOf = ({ range, first, last }: Pick<ActivityTime, 'range' | 'first' | 'last'>): TimeQuery => (range ? { range } : { from: first, to: last });

const DAY = 24 * 60 * 60 * 1000;

/** The days a time in UTC is made of, from its first moment up to the first one after it, as they're picked by hand. */
export const daysOf = (from: number, to: number) => ({ from: new Date(from).toISOString().slice(0, 10), to: new Date(to - 1).toISOString().slice(0, 10) });

/** The most days that can be picked, which the bot checks too. */
const MAX_DAYS = 366;
/** The year Discord began, so a year that's still being typed, like 0002, isn't taken for one. */
const EARLIEST_DAY = '2015-01-01';

const addDays = (day: string, days: number) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);

/**
 * The days once one of them was changed, with the other one moved along where they'd be the wrong way around or too far apart, or null while
 * it's no day that can be picked.
 */
export function pickDay(days: { from: string; to: string }, key: 'from' | 'to', day: string, today: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day < EARLIEST_DAY || day > today) return null;
  if (key === 'from') {
    const latest = addDays(day, MAX_DAYS - 1);
    const to = days.to < day ? day : days.to > latest ? latest : days.to;
    return { from: day, to };
  }
  const earliest = addDays(day, 1 - MAX_DAYS);
  const from = days.from > day ? day : days.from < earliest ? earliest : days.from;
  return { from, to: day };
}

/** The address's search for these, leaving out what's not set, like a search without a text or the first page. */
export function queryOf(values: Record<string, string | number | null | undefined>) {
  const set = Object.entries(values).flatMap(([name, value]) => (value && value !== 1 ? [[name, String(value)]] : []));
  return new URLSearchParams(set).toString();
}

/** The search of a page's address as the bot takes it, with what's there several times taken once. */
export const searchOf = (search: Record<string, string | string[] | undefined>) =>
  queryOf(Object.fromEntries(Object.entries(search).map(([name, value]) => [name, Array.isArray(value) ? value[0] : value])));
