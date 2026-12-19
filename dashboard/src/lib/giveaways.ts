import type { GiveawayAnswer, GiveawaySettings, ServerChannel } from 'bot/api';

import { isDuration } from '@/components/settings/duration-input';

/** The kinds of channels a giveaway can be posted in. */
export const GIVEAWAY_CHANNELS: ServerChannel['kind'][] = ['text', 'announcement'];

const MINUTE = 60 * 1000;

/** A day, which most giveaways run for, like /giveaway suggests. */
export const NEW_DURATION = 24 * 60;

const isWhole = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

export const isWinnerCount = (value: number, max: number) => isWhole(value, 1, max);

/** How many minutes are left until a running giveaway ends, as it's set. */
export const minutesLeft = (endsAt: number, now: number) => Math.round((endsAt - now) / MINUTE);

/** When a running giveaway ends, from the minutes left. */
export const endsAtIn = (minutes: number, now: number) => now + minutes * MINUTE;

/** A time on the next whole minute, as the date and time fields can't show seconds. */
export const wholeMinute = (time: number) => Math.ceil(time / MINUTE) * MINUTE;

/** Whether an end is as it was saved, or as far from now as a giveaway can run. */
export const isEndValid = (endsAt: number | null, saved: number | null, now: number, range: { min: number; max: number }) =>
  endsAt === saved || (endsAt !== null && isDuration(minutesLeft(endsAt, now), range));

/** What's wrong with the settings, or null when they can be saved. */
export type GiveawayProblem =
  'prize' | 'winners' | 'duration' | 'endsAt' | 'level' | 'memberAge' | 'accountAge' | 'bonus' | 'placePrizes' | 'claim' | 'sameRole';

export function giveawayProblem(settings: GiveawaySettings, answer: GiveawayAnswer): GiveawayProblem | null {
  const { limits } = answer;
  const age = { min: 1, max: limits.age };
  if (!settings.prize.trim()) return 'prize';
  if (!isWinnerCount(settings.winnerCount, limits.winners)) return 'winners';
  if (answer.status === 'draft' && !isDuration(settings.durationMinutes, limits.duration)) return 'duration';
  if (settings.endsAt !== null && settings.endsAt !== answer.settings.endsAt && !isDuration(minutesLeft(settings.endsAt, answer.now), limits.duration)) {
    return 'endsAt';
  }
  if (Number.isNaN(settings.endsAt)) return 'endsAt';
  if (settings.minLevel !== null && !isWhole(settings.minLevel, 1, limits.level)) return 'level';
  if (!isDuration(settings.minMemberMinutes, age, true)) return 'memberAge';
  if (!isDuration(settings.minAccountMinutes, age, true)) return 'accountAge';
  if (settings.bonusRoles.some(({ bonus }) => !isWhole(bonus, 1, limits.bonus))) return 'bonus';
  if (settings.placePrizes.some(({ name, count }) => !name.trim() || name.length > limits.placePrize || !isWhole(count, 1, limits.winners))) {
    return 'placePrizes';
  }
  if (!isDuration(settings.claimMinutes, limits.claim, true)) return 'claim';
  const ruleIds = [...settings.requiredRoleIds, ...settings.blockedRoleIds, ...settings.bonusRoles.map(({ roleId }) => roleId)];
  if (new Set(ruleIds).size !== ruleIds.length) return 'sameRole';
  return null;
}
