import { Prisma, type XpResult } from 'generated/prisma/client';

import type { ActivitySort } from 'api/types';

import { prisma } from 'database/index';

import type { ActivitySpan } from 'utility/leveling/activity';

/** What someone did, or everyone together: messages, how many earned XP or were on cooldown, minutes in voice that earned XP, and all XP. */
export interface ActivityCounts {
  messages: number;
  counted: number;
  cooldown: number;
  voice: number;
  xp: number;
}

const COUNTS = Prisma.raw(
  (['messages', 'counted', 'cooldown', 'voice', 'xp'] satisfies (keyof ActivityCounts)[]).map((name) => `SUM("${name}")::float8 AS "${name}"`).join(', '),
);

/** Whether a time is in the span. Times go in as text, as a timestamp without a time zone then takes the UTC time as it's written. */
const within = (time: Prisma.Sql, { from, to }: ActivitySpan) =>
  Prisma.sql`${time} >= ${new Date(from).toISOString()}::timestamp(3) AND ${time} < ${new Date(to).toISOString()}::timestamp(3)`;

/** What was done on a server, to select from, with the hour or day it was: single messages and time in voice by the hour, or the days. */
const activityIn = (guildId: string, span: ActivitySpan) =>
  span.stretch === 'day'
    ? Prisma.sql`(
        SELECT "userId", "day" AS "at", "messages", "counted", "cooldown", "voiceCounted" AS "voice", "xp"
        FROM "LevelingDay" WHERE "guildId" = ${guildId} AND ${within(Prisma.sql`"day"`, span)}
      ) AS "activity"`
    : Prisma.sql`(
        SELECT "userId", date_trunc('hour', "sentAt") AS "at", 1 AS "messages", ("result" = 'counted')::int AS "counted",
               ("result" = 'cooldown')::int AS "cooldown", 0 AS "voice", "xp"
        FROM "LevelingMessage" WHERE "guildId" = ${guildId} AND ${within(Prisma.sql`"sentAt"`, span)}
        UNION ALL
        SELECT "userId", date_trunc('hour', "from"), 0, 0, 0, CASE WHEN "result" = 'counted' THEN "minutes" ELSE 0 END, "xp"
        FROM "LevelingVoice" WHERE "guildId" = ${guildId} AND ${within(Prisma.sql`"from"`, span)}
      ) AS "activity"`;

/** What was done in each hour or day anything was, by everyone or someone. */
export const countActivity = (guildId: string, span: ActivitySpan, userId: string | null) =>
  prisma.$queryRaw<(ActivityCounts & { at: Date })[]>`
    SELECT "at", ${COUNTS} FROM ${activityIn(guildId, span)} ${userId === null ? Prisma.empty : Prisma.sql`WHERE "userId" = ${userId}`} GROUP BY "at"`;

const SORT_COLUMNS: Record<ActivitySort, Prisma.Sql> = {
  xp: Prisma.sql`SUM("xp")`,
  messages: Prisma.sql`SUM("messages")`,
  counted: Prisma.sql`SUM("counted")`,
  voice: Prisma.sql`SUM("voice")`,
};

/** Everyone who did anything, with their place, to select from. Ties go by user, like on the leaderboard. */
const rankedMembers = (guildId: string, span: ActivitySpan, sort: ActivitySort) => Prisma.sql`(
  SELECT "userId", ${COUNTS}, ROW_NUMBER() OVER (ORDER BY ${SORT_COLUMNS[sort]} DESC, "userId")::int AS "rank"
  FROM ${activityIn(guildId, span)} GROUP BY "userId" HAVING SUM("messages") + SUM("voice") + SUM("xp") > 0
) AS "ranked"`;

const amongUsers = (userIds: string[] | null) => (userIds === null ? Prisma.empty : Prisma.sql`WHERE "userId" = ANY(${userIds})`);

/** How many members did anything, all or only among these. */
export async function countActiveMembers(guildId: string, span: ActivitySpan, userIds: string[] | null) {
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    SELECT COUNT(*)::int AS "count" FROM ${rankedMembers(guildId, span, 'xp')} ${amongUsers(userIds)}`;
  return row?.count ?? 0;
}

/** What members did, whoever did the most first, all or only these, who keep their place among everyone. */
export const listActiveMembers = (guildId: string, span: ActivitySpan, sort: ActivitySort, userIds: string[] | null, take: number, skip: number) =>
  prisma.$queryRaw<(ActivityCounts & { userId: string; rank: number })[]>`
    SELECT * FROM ${rankedMembers(guildId, span, sort)} ${amongUsers(userIds)} ORDER BY "rank" LIMIT ${take} OFFSET ${skip}`;

const messagesIn = (guildId: string, { from, to }: ActivitySpan, userId: string | null): Prisma.LevelingMessageWhereInput => ({
  guildId,
  ...(userId !== null && { userId }),
  sentAt: { gte: new Date(from), lt: new Date(to) },
});

/** How many messages had each result, of the ones that are still kept one by one. */
export async function countMessageResults(guildId: string, span: ActivitySpan, userId: string | null): Promise<Partial<Record<XpResult, number>>> {
  const groups = await prisma.levelingMessage.groupBy({ by: ['result'], where: messagesIn(guildId, span, userId), _count: true });
  return Object.fromEntries(groups.map(({ result, _count }) => [result, _count]));
}

/** Someone's messages, newest first, all or the ones with a result. */
export const listMessages = (guildId: string, span: ActivitySpan, userId: string, result: XpResult | null, take: number, skip: number) =>
  prisma.levelingMessage.findMany({
    where: { ...messagesIn(guildId, span, userId), ...(result && { result }) },
    orderBy: [{ sentAt: 'desc' }, { messageId: 'desc' }],
    take,
    skip,
  });

/** Someone's stretches in voice, oldest first. */
export const listVoice = (guildId: string, { from, to }: ActivitySpan, userId: string) =>
  prisma.levelingVoice.findMany({ where: { guildId, userId, from: { gte: new Date(from), lt: new Date(to) } }, orderBy: { from: 'asc' } });

/**
 * The first day messages and time in voice were noted on a server, or null before then, and whether there's XP from before, which is only
 * known as an amount.
 */
export async function trackingStart(guildId: string, userId: string | null) {
  const [first, earlier] = await Promise.all([
    prisma.levelingDay.findFirst({
      where: { guildId, OR: [{ messages: { gt: 0 } }, { voiceMinutes: { gt: 0 } }] },
      orderBy: { day: 'asc' },
      select: { day: true },
    }),
    prisma.levelingDay.findFirst({
      where: { guildId, ...(userId !== null && { userId }), messages: 0, voiceMinutes: 0, xp: { gt: 0 } },
      select: { day: true },
    }),
  ]);
  return { since: first?.day.getTime() ?? null, hasEarlierXp: earlier !== null };
}
