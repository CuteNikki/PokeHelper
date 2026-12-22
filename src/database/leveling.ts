import { loadOrMake } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';
import { noteMessage, noteVoiceMinute, type XpSource } from 'database/levelingTracking';

import type { LevelingMessage, LevelingMessageKind, LevelingMessages, LevelingSettings } from 'api/types';

import { type GuildLeveling, type MultiplierTarget, Prisma } from 'generated/prisma/client';
import { currentSpan, endedPeriods, type PeriodSpan } from 'utility/leveling/rules';

/** Where each message is stored, which {@link saveLevelingMessages} writes. */
export const LEVELING_MESSAGE_COLUMNS = { levelUp: 'levelUpMessage', weekly: 'weeklyMessage', monthly: 'monthlyMessage' } as const satisfies Record<
  LevelingMessageKind,
  keyof GuildLeveling
>;
type MessageColumn = (typeof LEVELING_MESSAGE_COLUMNS)[LevelingMessageKind];

// Pure, so what has no database, like drawing a card, can use them too
export { getLevelFromXP, getXPForLevel } from 'utility/leveling/xp';

export const getGuildLevelingConfiguration = async (guildId: string) =>
  prisma.guildLeveling.findUnique({
    where: { guildId },
    include: { rewards: true, multipliers: true },
  });

const WITH_LISTS = { rewards: true, multipliers: true } as const;

export const updateGuildLevelingConfiguration = async (guildId: string, query: Partial<Omit<GuildLeveling, 'guildId' | MessageColumn>>) =>
  loadOrMake(() => prisma.guildLeveling.upsert({ where: { guildId }, update: query, create: { guildId, ...query }, include: WITH_LISTS }));

// Rewards and multipliers go along through the database. Nothing to delete, like when reset twice, is fine
export const deleteGuildLevelingConfiguration = async (guildId: string) => prisma.guildLeveling.deleteMany({ where: { guildId } });

/** Which XP: all of it, or what was earned since the last weekly or monthly reset. */
export type LevelPeriod = 'allTime' | 'weekly' | 'monthly';
/** The periods that start over, each with a winner. */
export type ResetPeriod = Exclude<LevelPeriod, 'allTime'>;
/** Which XP a leaderboard is about: all of it, this week's or month's, or a certain one's, like the one that just ended. */
export type XpPeriod = LevelPeriod | PeriodSpan;

/**
 * Add XP to someone's all-time XP, and note the message or minute in voice it's from, which weeks and months are summed up from, all at
 * once, so what's noted always adds up to the XP. Returns the all-time XP.
 * @param baseXp How much of it there would be without multipliers, which the leaderboards across servers go by.
 */
export async function addXpToUser(guildId: string, userId: string, xpToAdd: number, baseXp: number, source: XpSource) {
  const earned = { guildId, userId, result: 'counted' as const, baseXp, xp: xpToAdd };
  const notes = 'messageId' in source ? noteMessage({ ...earned, ...source }) : noteVoiceMinute({ ...earned, ...source });
  const total = prisma.level.upsert({
    where: { guildId_userId: { guildId, userId } },
    update: { xp: { increment: xpToAdd }, baseXp: { increment: baseXp } },
    create: { guildId, userId, xp: xpToAdd, baseXp },
  });
  const [allTime] = await prisma.$transaction([total, ...notes]);
  return allTime;
}

/**
 * The XP of everyone in these guilds in a period, to select from: a row per guild and member who earned any in it. A week or month is the sum
 * of its days.
 */
function xpIn(guildIds: string[], period: XpPeriod): Prisma.Sql {
  if (period === 'allTime') {
    return Prisma.sql`(SELECT "guildId", "userId", "xp", "baseXp" FROM "UserLeveling" WHERE "guildId" = ANY(${guildIds})) AS "earned"`;
  }
  const { from, to } = typeof period === 'string' ? currentSpan(period, new Date()) : period;
  // Times go in as text, as a timestamp without a time zone then takes the UTC time as it's written
  return Prisma.sql`(
    SELECT "guildId", "userId", SUM("xp") AS "xp", SUM("baseXp") AS "baseXp" FROM "LevelingDay"
    WHERE "guildId" = ANY(${guildIds}) AND "day" >= ${from.toISOString()}::timestamp(3) AND "day" < ${to.toISOString()}::timestamp(3)
    GROUP BY 1, 2 HAVING SUM("baseXp") > 0 OR SUM("xp") > 0
  ) AS "earned"`;
}

/** Someone's XP in a period, or null when they didn't earn any. */
export async function getUserLevelingData(guildId: string, userId: string, period: XpPeriod = 'allTime'): Promise<{ xp: number } | null> {
  // As floats, here and below, as a sum can be more than an integer holds
  const [own] = await prisma.$queryRaw<{ xp: number }[]>`
    SELECT "xp"::float8 FROM ${xpIn([guildId], period)} WHERE "userId" = ${userId}`;
  return own ?? null;
}

export async function getTopUsersByXP(guildId: string, period: XpPeriod, take: number = 10, skip: number = 0, sortOrder: 'asc' | 'desc' = 'desc') {
  const direction = sortOrder === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  // Ties by user, so the order is the same on every page and someone can be found in it
  return prisma.$queryRaw<{ userId: string; xp: number }[]>`
    SELECT "userId", "xp"::float8 FROM ${xpIn([guildId], period)}
    ORDER BY "earned"."xp" ${direction}, "userId" LIMIT ${take} OFFSET ${skip}`;
}

/** How many members earned any XP in a period, and how much together. */
export async function getXpTotals(guildId: string, period: XpPeriod): Promise<{ members: number; membersXp: number }> {
  const [totals] = await prisma.$queryRaw<{ members: number; membersXp: number }[]>`
    SELECT COUNT(*)::int AS "members", COALESCE(SUM("xp"), 0)::float8 AS "membersXp" FROM ${xpIn([guildId], period)} WHERE "xp" > 0`;
  return totals ?? { members: 0, membersXp: 0 };
}

/** Where someone is on a period's leaderboard, in the order it's shown, or null when they aren't on it. */
export async function getLeaderboardPosition(guildId: string, userId: string, period: XpPeriod, sortOrder: 'asc' | 'desc'): Promise<number | null> {
  const own = await getUserLevelingData(guildId, userId, period);
  if (!own) return null;
  const isAhead = sortOrder === 'desc' ? Prisma.sql`"xp" > ${own.xp}` : Prisma.sql`"xp" < ${own.xp}`;
  const [ahead] = await prisma.$queryRaw<{ count: number }[]>`
    SELECT COUNT(*)::int AS "count" FROM ${xpIn([guildId], period)} WHERE ${isAhead} OR ("xp" = ${own.xp} AND "userId" < ${userId})`;
  return (ahead?.count ?? 0) + 1;
}

export async function getTotalUsersWithXP(guildId: string, period: XpPeriod = 'allTime') {
  const [total] = await prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS "count" FROM ${xpIn([guildId], period)}`;
  return total?.count ?? 0;
}

/** Someone's rank in a period: their place on the leaderboard, ties included, or right after everyone on it when they aren't. */
export const getUserRank = async (guildId: string, userId: string, period: XpPeriod) =>
  (await getLeaderboardPosition(guildId, userId, period, 'desc')) ?? (await getTotalUsersWithXP(guildId, period)) + 1;

/**
 * Start the weeks and months that ended while leveling was off over, now, without a winner, as the resets skip servers where it's off. The
 * week or month it was turned off in goes on, so turning it off and on again doesn't lose what was earned in it.
 * @param before The settings while leveling was off, or none for a server setting it up, which starts both now.
 * @returns The new start of each period that started over, to save with the settings.
 */
function restartEndedPeriods(before: GuildLeveling | null, now: Date) {
  const periods: readonly ResetPeriod[] = before ? endedPeriods(before, now) : ['weekly', 'monthly'];
  return { ...(periods.includes('weekly') && { weeklyLastResetAt: now }), ...(periods.includes('monthly') && { monthlyLastResetAt: now }) };
}

/** Turn leveling on. Weeks and months that ended while it was off start over now, see {@link restartEndedPeriods}. */
export const enableGuildLeveling = (guildId: string) =>
  prisma.$transaction(async (tx) => {
    // One at a time, so the periods aren't started over twice
    await tx.$queryRaw`SELECT 1 FROM "GuildLeveling" WHERE "guildId" = ${guildId} FOR UPDATE`;
    const before = await tx.guildLeveling.findUnique({ where: { guildId } });
    if (before?.enabled) return;
    const started = restartEndedPeriods(before, new Date());
    await tx.guildLeveling.upsert({ where: { guildId }, update: { enabled: true, ...started }, create: { guildId, enabled: true, ...started } });
  });

/** Record who won the week or month that ended, and that its reset is done. The new one starts from zero by itself, as it's other days. */
export const recordReset = (guildId: string, period: ResetPeriod, winnerId: string | null, winnerRole: string | null) =>
  prisma.guildLeveling.update({
    where: { guildId },
    data:
      period === 'weekly'
        ? { weeklyLastWinner: winnerId, weeklyWinnerRole: winnerRole, weeklyLastResetAt: new Date() }
        : { monthlyLastWinner: winnerId, monthlyWinnerRole: winnerRole, monthlyLastResetAt: new Date() },
  });

export const getActiveLevelingConfigs = () =>
  prisma.guildLeveling.findMany({
    where: {
      enabled: true,
    },
  });

/** The configurations of every guild where leveling and voice XP are on, with what giving XP needs. */
export const getVoiceLevelingConfigs = () =>
  prisma.guildLeveling.findMany({
    where: { enabled: true, voiceXp: true },
    include: { rewards: true, multipliers: true },
  });

/** Get a guild's leveling configuration, creating the default one, which has leveling turned off, if there's none yet. */
export async function getOrCreateGuildLevelingConfiguration(guildId: string) {
  await ensureGuild(guildId);
  return loadOrMake(() => prisma.guildLeveling.upsert({ where: { guildId }, update: {}, create: { guildId }, include: WITH_LISTS }));
}

type LevelingConfiguration = Prisma.GuildLevelingGetPayload<{ include: typeof WITH_LISTS }>;

/**
 * Save all settings at once, unless they were changed since they were loaded. Only what's different in the lists is touched, so the rest
 * keeps its order. Turning leveling on starts the weeks and months that ended while it was off over, like {@link enableGuildLeveling}.
 * @param isCurrent Whether the saved settings are still the ones that were loaded.
 * @returns Whether they were saved.
 */
export const saveLevelingSettings = async (guildId: string, settings: LevelingSettings, isCurrent: (config: LevelingConfiguration) => boolean) =>
  prisma.$transaction(async (tx) => {
    // One at a time, so two pages can't both find the settings unchanged
    await tx.$queryRaw`SELECT 1 FROM "GuildLeveling" WHERE "guildId" = ${guildId} FOR UPDATE`;
    const before = await tx.guildLeveling.findUnique({ where: { guildId }, include: WITH_LISTS });
    if (!before || !isCurrent(before)) return false;

    const { rewards, channelMultipliers, roleMultipliers, ...columns } = settings;
    const started = settings.enabled && !before.enabled ? restartEndedPeriods(before, new Date()) : {};
    await tx.guildLeveling.update({ where: { guildId }, data: { ...columns, ...started } });

    const isKept = (saved: { roleId: string; level: number }) => rewards.some(({ roleId, level }) => roleId === saved.roleId && level === saved.level);
    await tx.guildLevelingReward.deleteMany({ where: { id: { in: before.rewards.filter((reward) => !isKept(reward)).map(({ id }) => id) } } });
    const isNew = (reward: { roleId: string; level: number }) =>
      !before.rewards.some(({ roleId, level }) => roleId === reward.roleId && level === reward.level);
    await tx.guildLevelingReward.createMany({ data: rewards.filter(isNew).map(({ roleId, level }) => ({ guildId, roleId, level })) });

    const multipliers = [
      ...channelMultipliers.map((entry) => ({ ...entry, type: 'channel' as const })),
      ...roleMultipliers.map((entry) => ({ ...entry, type: 'role' as const })),
    ];
    await tx.levelingMultiplier.deleteMany({ where: { guildId, targetId: { notIn: multipliers.map(({ id }) => id) } } });
    for (const { id: targetId, type, multiplier } of multipliers) {
      const saved = before.multipliers.find((entry) => entry.targetId === targetId);
      if (saved?.multiplier === multiplier && saved.type === type) continue;
      await tx.levelingMultiplier.upsert({
        where: { guildId_targetId: { guildId, targetId } },
        update: { multiplier, type },
        create: { guildId, targetId, type, multiplier },
      });
    }
    return true;
  });

/**
 * Save the announcements, each with its other settings next to the parts of its content, unless they were changed since they were loaded.
 * @param isCurrent Whether the saved messages are still the ones that were loaded.
 * @returns Whether they were saved.
 */
export const saveLevelingMessages = async (guildId: string, messages: Partial<LevelingMessages>, isCurrent: (config: GuildLeveling) => boolean) =>
  prisma.$transaction(async (tx) => {
    // One at a time, so two pages can't both find the messages unchanged
    await tx.$queryRaw`SELECT 1 FROM "GuildLeveling" WHERE "guildId" = ${guildId} FOR UPDATE`;
    const before = await tx.guildLeveling.findUnique({ where: { guildId } });
    if (!before || !isCurrent(before)) return false;
    const columns = (Object.entries(messages) as [LevelingMessageKind, LevelingMessage][]).map(([kind, { content, ...rest }]) => [
      LEVELING_MESSAGE_COLUMNS[kind],
      { ...content, ...rest },
    ]);
    await tx.guildLeveling.update({ where: { guildId }, data: Object.fromEntries(columns) as Prisma.GuildLevelingUpdateInput });
    return true;
  });

/** Set the multiplier of a channel, category or role, or remove it with null. */
export const setLevelingMultiplier = async (guildId: string, targetId: string, type: MultiplierTarget, multiplier: number | null) =>
  multiplier === null
    ? prisma.levelingMultiplier.deleteMany({ where: { guildId, targetId } })
    : prisma.levelingMultiplier.upsert({
        where: { guildId_targetId: { guildId, targetId } },
        update: { multiplier, type },
        create: { guildId, targetId, type, multiplier },
      });

/** Set the level a reward role is given at, or remove the reward with null. A role is the reward for one level at most. */
export const setLevelingReward = async (guildId: string, roleId: string, level: number | null) =>
  prisma.$transaction(async (tx) => {
    await tx.guildLevelingReward.deleteMany({ where: { guildId, roleId } });
    if (level !== null) await tx.guildLevelingReward.create({ data: { guildId, roleId, level } });
  });

/** Get the IDs of the members of a guild with at least some XP, like everyone who reached a level. */
export const getUserIdsWithXp = async (guildId: string, minimumXp: number) =>
  (await prisma.level.findMany({ where: { guildId, xp: { gte: minimumXp } }, select: { userId: true } })).map((level) => level.userId);

/** The guilds that have their leaderboard on the website. Ones that turned leveling off don't. */
export const getPublicLevelingGuildIds = async () =>
  (await prisma.guildLeveling.findMany({ where: { enabled: true, publicLeaderboard: true }, select: { guildId: true } })).map(({ guildId }) => guildId);

/** These guilds by the XP everyone earned there before multipliers, with how many people did. Ones without any are left out. */
export const getTopGuildsByBaseXp = async (guildIds: string[], period: LevelPeriod) =>
  prisma.$queryRaw<{ guildId: string; xp: number; people: number }[]>`
    SELECT "guildId", SUM("baseXp")::float8 AS "xp", COUNT(*)::int AS "people"
    FROM ${xpIn(guildIds, period)} WHERE "baseXp" > 0 GROUP BY "guildId" ORDER BY 2 DESC, 1`;

/** Who earned the most XP before multipliers in these guilds together, in which of them they did, and how many people earned any at all. */
export async function getTopUsersByBaseXp(guildIds: string[], period: LevelPeriod, take: number, skip: number) {
  const earned = Prisma.sql`FROM ${xpIn(guildIds, period)} WHERE "baseXp" > 0`;
  const [users, [count]] = await Promise.all([
    prisma.$queryRaw<{ userId: string; xp: number; servers: string[] }[]>`
      SELECT "userId", SUM("baseXp")::float8 AS "xp", ARRAY_AGG("guildId" ORDER BY "baseXp" DESC) AS "servers"
      ${earned} GROUP BY "userId" ORDER BY 2 DESC, 1 LIMIT ${take} OFFSET ${skip}`,
    prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(DISTINCT "userId")::int AS "total" ${earned}`,
  ]);
  return { users, total: count?.total ?? 0 };
}
