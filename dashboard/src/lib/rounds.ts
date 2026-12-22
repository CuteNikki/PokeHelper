import type { RoundInfo, RoundLength, RoundLimits, RoundUnit } from 'bot/api';
import type { useTranslations } from 'next-intl';

/** The page with a server's rounds, under the server's, and the ones of each round under it. */
export const ROUNDS_PATH = 'leveling/rounds';

export const ROUND_UNITS: RoundUnit[] = ['days', 'weeks', 'months'];

export type RoundTexts = ReturnType<typeof useTranslations<'rounds'>>;

/** What a length is called, like Weekly or Every 3 days. */
export const lengthName = ({ every, unit }: RoundLength, t: RoundTexts) => t(`names.${unit}`, { count: every });
/** What a round is called: the name it was given, or one by its length, in the page's language. */
export const roundName = ({ name, ...length }: RoundLength & Pick<RoundInfo, 'name'>, t: RoundTexts) => name ?? lengthName(length, t);

type LeaderboardTexts = ReturnType<typeof useTranslations<'leaderboard'>>;
/** What the round going on is called on the leaderboard: this week or this month where it's just that. */
export function roundPeriodName(round: RoundLength & Pick<RoundInfo, 'name'>, t: LeaderboardTexts, tRounds: RoundTexts) {
  if (round.name === null && round.every === 1 && round.unit !== 'days') return t(round.unit === 'weeks' ? 'periods.weekly' : 'periods.monthly');
  return roundName(round, tRounds);
}

/** Whether a round can be that long. The bot checks it again. */
export const isRoundLength = ({ every, unit }: RoundLength, limits: RoundLimits) => Number.isInteger(every) && every >= 1 && every <= limits.length[unit];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** From how many hours on the time left is said in days. */
const DAYS_FROM = 48;

/** How much is left until a round is over, in whole days, or in hours near the end. */
export function timeLeft(to: number, now: number): { unit: 'days' | 'hours'; count: number } {
  const hours = Math.max(0, Math.ceil((to - now) / HOUR));
  return hours >= DAYS_FROM ? { unit: 'days', count: Math.floor((to - now) / DAY) } : { unit: 'hours', count: hours };
}
