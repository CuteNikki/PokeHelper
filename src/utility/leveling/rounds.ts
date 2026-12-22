import type { RoundKind } from 'api/types';

import type { LevelingRound, RoundUnit } from 'generated/prisma/client';
import { DAY } from 'utility/duration';
import type { Translate } from 'utility/i18next';
import { startOfDay, startOfMonth, startOfWeek } from 'utility/leveling/rules';

/** Rounds are leaderboards that start over, each with its own winner. This is when they do, and what they're called. */

/** The most rounds a server can have. */
export const MAX_ROUNDS = 5;
export const MAX_ROUND_NAME = 32;
export const ROUND_UNITS = ['days', 'weeks', 'months'] as const satisfies readonly RoundUnit[];
/** The longest a round can be in each unit, which is about a year in all of them. */
export const MAX_ROUND_LENGTH: Record<RoundUnit, number> = { days: 365, weeks: 52, months: 12 };

/** How long a round is, like 3 days. */
export type RoundLength = Pick<LevelingRound, 'every' | 'unit'>;
type Timed = RoundLength & Pick<LevelingRound, 'startedAt'>;

/** The time a round is about, from its first moment up to the first one after it. */
export interface Span {
  from: Date;
  to: Date;
}

/** The rounds a server has from the start: a week and a month. */
export const defaultRounds = (now: Date) => (['weeks', 'months'] as const).map((unit) => ({ every: 1, unit, startedAt: startOf(unit, now), createdAt: now }));

export const isRoundLength = ({ every, unit }: RoundLength) => Number.isInteger(every) && every >= 1 && every <= MAX_ROUND_LENGTH[unit];

/** The first moment of the day, week or month a time is in, all in UTC. */
export function startOf(unit: RoundUnit, time: Date): Date {
  if (unit === 'months') return startOfMonth(time);
  return unit === 'weeks' ? startOfWeek(time) : startOfDay(time);
}

/** When a round that started then is over, which is when the next one starts. */
export function endOf({ every, unit }: RoundLength, from: Date): Date {
  if (unit === 'months') return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + every, 1));
  return new Date(from.getTime() + every * (unit === 'weeks' ? 7 * DAY : DAY));
}

/** The rounds that are over and weren't ended yet, the oldest first. Mostly none, or one, but more once the bot was offline for long. */
export function endedRounds(round: Timed, now: Date): Span[] {
  const ended: Span[] = [];
  for (let from = round.startedAt, to = endOf(round, from); to <= now; from = to, to = endOf(round, from)) ended.push({ from, to });
  return ended;
}

/** The round going on now, also while the last one still has to be ended. */
export function currentRound(round: Timed, now: Date): Span {
  const from = endedRounds(round, now).at(-1)?.to ?? round.startedAt;
  return { from, to: endOf(round, from) };
}

/**
 * When the round going on started once it gets another length, or once leveling is turned on again: where it did, with what was earned
 * since, or today, this week or this month if it would be over already.
 */
export function restartOf({ startedAt, ...length }: Timed, now: Date): Date {
  const start = startOf(length.unit, startedAt);
  return endOf(length, start) > now ? start : startOf(length.unit, now);
}

/** What a round of this length is, whatever it's called: a calendar week or month, which texts have their own words for, or another. */
const lengthKind = ({ every, unit }: RoundLength): RoundKind => {
  if (every !== 1 || unit === 'days') return 'round';
  return unit === 'weeks' ? 'weekly' : 'monthly';
};
/** Which texts a round has: the ones about weeks and months only while it has no name of its own. */
export const roundKind = (round: RoundLength & Pick<LevelingRound, 'name'>): RoundKind => (round.name === null ? lengthKind(round) : 'round');

/** What a round is called: the name it was given, or one by its length, like Weekly. */
export const roundName = ({ name, every, unit }: RoundLength & Pick<LevelingRound, 'name'>, t: Translate) =>
  name ?? t(`leveling.rounds.names.${unit}`, { count: every });

/** A name as it's saved, or null for the one by its length. */
export const asRoundName = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, MAX_ROUND_NAME).trim() || null;

/** About how many days each unit has, to tell which round is shorter. */
const UNIT_DAYS: Record<RoundUnit, number> = { days: 1, weeks: 7, months: 30 };
const daysOf = ({ every, unit }: RoundLength) => every * UNIT_DAYS[unit];

/** Rounds as they're listed everywhere: the shortest first, and of the same length the oldest. */
export const sortRounds = <T extends RoundLength & Pick<LevelingRound, 'id' | 'createdAt'>>(rounds: T[]): T[] =>
  rounds.toSorted((a, b) => daysOf(a) - daysOf(b) || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));

/**
 * The round a button or an address means, by its ID. The weekly and monthly one also go by these words, from when every server had just
 * those two, so old buttons and links still work.
 */
export const findRound = <T extends RoundLength & Pick<LevelingRound, 'id'>>(rounds: T[], key: string): T | undefined =>
  rounds.find((round) => round.id === key) ?? (key === 'weekly' || key === 'monthly' ? rounds.find((round) => lengthKind(round) === key) : undefined);

/** What a round goes by in an address: weekly or monthly for the first one that long, or its ID. */
export function roundKey<T extends RoundLength & Pick<LevelingRound, 'id'>>(rounds: T[], id: string): string {
  const round = rounds.find((entry) => entry.id === id);
  const kind = round ? lengthKind(round) : 'round';
  return kind !== 'round' && findRound(rounds, kind)?.id === id ? kind : id;
}
