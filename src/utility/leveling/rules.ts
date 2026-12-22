import type { ResetPeriod } from 'database/leveling';

import type { GuildLeveling, XpResult } from 'generated/prisma/client';

/** The most rewards, and the most channels or roles in each filter. */
export const MAX_LIST = 20;
/** The most multipliers of channels, and of roles. Fewer, as each gets a row with a button in the panel, and a message can only have so many components. */
export const MAX_MULTIPLIERS = 10;
export const MAX_LEVEL = 1000;
export const MAX_MULTIPLIER = 10;

/** Where a message was sent and who sent it, which decides whether it earns XP and how much. */
export interface XpContext {
  /** The channel it was sent in, followed by its parents. Filters and multipliers on any of them apply. */
  channelIds: string[];
  roleIds: string[];
}

export interface Multiplier {
  targetId: string;
  multiplier: number;
}

type Filters = Pick<GuildLeveling, 'ignoredChannels' | 'enabledChannels' | 'ignoredRoles' | 'enabledRoles'>;

/**
 * Whether the channel or a role keeps a message from earning XP, by the ignored and only-these channel and role lists, or null if nothing
 * does. Ignoring always wins, and the only-these lists only apply when they aren't empty.
 */
export function ignoredBy(config: Filters, context: XpContext): 'channel' | 'role' | null {
  const inChannels = (list: string[]) => context.channelIds.some((id) => list.includes(id));
  const hasRoles = (list: string[]) => context.roleIds.some((id) => list.includes(id));

  if (inChannels(config.ignoredChannels)) return 'channel';
  if (hasRoles(config.ignoredRoles)) return 'role';
  if (config.enabledChannels.length > 0 && !inChannels(config.enabledChannels)) return 'channel';
  if (config.enabledRoles.length > 0 && !hasRoles(config.enabledRoles)) return 'role';
  return null;
}

/**
 * The multiplier for a message: the highest one of its channel, the channel's parents and the member's roles.
 * They never stack, and without any that apply it's 1.
 */
export function getMultiplier(multipliers: Multiplier[], context: XpContext): number {
  const applying = multipliers.filter((entry) => context.channelIds.includes(entry.targetId) || context.roleIds.includes(entry.targetId));
  return applying.length > 0 ? Math.max(...applying.map((entry) => entry.multiplier)) : 1;
}

/** The XP a message earns: the base amount times the multiplier, rounded to a whole number. */
export const applyMultiplier = (baseXp: number, multiplier: number) => Math.round(baseXp * multiplier);

/** The reward roles a member at a level should have: every reward up to and including that level. */
export const getEarnedRewardRoles = (rewards: { level: number; roleId: string }[], level: number) =>
  rewards.filter((reward) => reward.level <= level).map((reward) => reward.roleId);

/** The start of the week a time is in: Monday 00:00 UTC. */
export function startOfWeek(now: Date): Date {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  // getUTCDay is 0 for Sunday, which belongs to the week that started six days before
  const daysSinceMonday = (start.getUTCDay() + 6) % 7;
  start.setUTCDate(start.getUTCDate() - daysSinceMonday);
  return start;
}

/** The start of the month a time is in: the 1st at 00:00 UTC. */
export const startOfMonth = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/** When the week or month a time is in ends, which starts its leaderboard over. */
export function nextReset(period: ResetPeriod, now: Date): Date {
  if (period === 'monthly') return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const end = startOfWeek(now);
  end.setUTCDate(end.getUTCDate() + 7);
  return end;
}

const startOfPeriod = (period: ResetPeriod, now: Date) => (period === 'weekly' ? startOfWeek(now) : startOfMonth(now));

/** The time a weekly or monthly leaderboard is about, from its first moment up to the first one after it. */
export interface PeriodSpan {
  period: ResetPeriod;
  from: Date;
  to: Date;
}

/** The week or month a time is in. */
export const currentSpan = (period: ResetPeriod, now: Date): PeriodSpan => ({ period, from: startOfPeriod(period, now), to: nextReset(period, now) });

/**
 * What a reset that's due is about: the week or month of the last reset, or of the setup if there was none, and any after it that were
 * missed, up to the start of the one going on now, which keeps what was earned in it before the reset.
 */
export const endedSpan = (period: ResetPeriod, lastResetAt: Date | null, createdAt: Date, now: Date): PeriodSpan => ({
  period,
  from: startOfPeriod(period, lastResetAt ?? createdAt),
  to: startOfPeriod(period, now),
});

/** Whether the weekly or monthly XP should be reset: the last reset, or the setup if there was none, was before this week or month started. */
export const isResetDue = (period: ResetPeriod, lastResetAt: Date | null, createdAt: Date, now: Date) =>
  (lastResetAt ?? createdAt) < startOfPeriod(period, now);

/**
 * The periods that ended while leveling was off, which start over when it's turned back on. The week or month it was turned off in
 * goes on, with what was earned in it so far.
 */
export const endedPeriods = (config: Pick<GuildLeveling, 'weeklyLastResetAt' | 'monthlyLastResetAt' | 'createdAt'>, now: Date) =>
  (['weekly', 'monthly'] as const).filter((period) =>
    isResetDue(period, period === 'weekly' ? config.weeklyLastResetAt : config.monthlyLastResetAt, config.createdAt, now),
  );

/** Someone in a voice channel, for whether they earn XP there. */
export interface VoiceListener {
  id: string;
  bot: boolean;
  /** Deafened by themselves or the server. */
  deafened: boolean;
}

/**
 * Who in a voice channel earns XP for the minute: everyone who can hear, as long as someone else who can hear is there too.
 * So nobody earns XP alone, deafened or only with bots. Being muted is fine, as plenty of people just listen.
 */
export function getVoiceEarners(listeners: VoiceListener[]): string[] {
  const hearing = listeners.filter((listener) => !listener.bot && !listener.deafened);
  return hearing.length >= 2 ? hearing.map((listener) => listener.id) : [];
}

/**
 * What becomes of a minute in voice. What the server set comes first, then what the member did, and being alone last.
 * @param earns Whether they're one of the channel's {@link getVoiceEarners}.
 */
export function voiceResult(config: Filters, context: XpContext, voice: { isAfkChannel: boolean; deafened: boolean; earns: boolean }): XpResult {
  if (voice.isAfkChannel) return 'afk';
  const ignored = ignoredBy(config, context);
  if (ignored) return ignored;
  if (voice.deafened) return 'deafened';
  return voice.earns ? 'counted' : 'alone';
}
