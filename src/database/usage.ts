import { Prisma, type UsageKind } from 'generated/prisma/client';

import { prisma } from 'database/index';

/** How often something happened on a server in an hour or on a day. */
export interface UsageCount {
  guildId: string;
  /** The start of the hour or day, in UTC. */
  at: Date;
  kind: UsageKind;
  name: string;
  count: number;
}

/** How often someone used something on a server on a day. */
export interface MemberUsageCount extends UsageCount {
  userId: string;
}

// Each list goes in with one query, as arrays unnested into rows, adding to what's counted already. Times go in as text, as a
// timestamp without a time zone then takes the UTC time as it's written
const column = <T>(counts: T[], pick: (count: T) => string | number) => counts.map(pick);

/** Add counts to the hours, days and members counted so far, all at once, so nothing is counted twice when it fails. */
export async function addUsage(hours: UsageCount[], days: UsageCount[], members: MemberUsageCount[]) {
  await prisma.$transaction([
    prisma.$executeRaw`
      INSERT INTO "UsageHour" ("guildId", "hour", "kind", "name", "count")
      SELECT g, h::timestamp(3), k::"UsageKind", n, c
      FROM unnest(${column(hours, (count) => count.guildId)}::text[], ${column(hours, (count) => count.at.toISOString())}::text[],
                  ${column(hours, (count) => count.kind)}::text[], ${column(hours, (count) => count.name)}::text[],
                  ${column(hours, (count) => count.count)}::int[]) AS t(g, h, k, n, c)
      ON CONFLICT ("guildId", "hour", "kind", "name") DO UPDATE SET "count" = "UsageHour"."count" + EXCLUDED."count"`,
    prisma.$executeRaw`
      INSERT INTO "UsageDay" ("guildId", "day", "kind", "name", "count")
      SELECT g, d::timestamp(3), k::"UsageKind", n, c
      FROM unnest(${column(days, (count) => count.guildId)}::text[], ${column(days, (count) => count.at.toISOString())}::text[],
                  ${column(days, (count) => count.kind)}::text[], ${column(days, (count) => count.name)}::text[],
                  ${column(days, (count) => count.count)}::int[]) AS t(g, d, k, n, c)
      ON CONFLICT ("guildId", "day", "kind", "name") DO UPDATE SET "count" = "UsageDay"."count" + EXCLUDED."count"`,
    prisma.$executeRaw`
      INSERT INTO "UsageMember" ("guildId", "userId", "day", "kind", "name", "count")
      SELECT g, u, d::timestamp(3), k::"UsageKind", n, c
      FROM unnest(${column(members, (count) => count.guildId)}::text[], ${column(members, (count) => count.userId)}::text[],
                  ${column(members, (count) => count.at.toISOString())}::text[], ${column(members, (count) => count.kind)}::text[],
                  ${column(members, (count) => count.name)}::text[], ${column(members, (count) => count.count)}::int[]) AS t(g, u, d, k, n, c)
      ON CONFLICT ("guildId", "userId", "day", "kind", "name") DO UPDATE SET "count" = "UsageMember"."count" + EXCLUDED."count"`,
  ]);
}

/** Forget the hours from before one time and who used what from before another. The days stay. */
export const forgetOldUsage = (hoursBefore: Date, membersBefore: Date) =>
  prisma.$transaction([
    prisma.usageHour.deleteMany({ where: { hour: { lt: hoursBefore } } }),
    prisma.usageMember.deleteMany({ where: { day: { lt: membersBefore } } }),
  ]);

/** Which table counts are read from: the hours, kept for a while, or the days, kept for good. */
export type UsageTable = 'hour' | 'day';

const TABLES = {
  hour: { table: Prisma.raw('"UsageHour"'), at: Prisma.raw('"hour"') },
  day: { table: Prisma.raw('"UsageDay"'), at: Prisma.raw('"day"') },
} as const;

/** One server's counts, or every server's with null. */
const inServer = (guildId: string | null) => (guildId === null ? Prisma.empty : Prisma.sql`AND "guildId" = ${guildId}`);

/** How often each kind of thing happened in each hour or day from a time on. */
export function countByStretch(from: UsageTable, guildId: string | null, since: Date, until: Date) {
  const { table, at } = TABLES[from];
  return prisma.$queryRaw<{ at: Date; kind: UsageKind; count: number }[]>`
    SELECT ${at} AS "at", "kind", sum("count")::int AS "count"
    FROM ${table}
    WHERE ${at} >= ${since} AND ${at} < ${until} ${inServer(guildId)}
    GROUP BY 1, 2`;
}

/** How often each kind of thing happened between two times. */
export function countByKind(from: UsageTable, guildId: string | null, since: Date, until: Date) {
  const { table, at } = TABLES[from];
  return prisma.$queryRaw<{ kind: UsageKind; count: number }[]>`
    SELECT "kind", sum("count")::int AS "count"
    FROM ${table}
    WHERE ${at} >= ${since} AND ${at} < ${until} ${inServer(guildId)}
    GROUP BY 1`;
}

/**
 * The names of these kinds used most between two times, with how often. With `feature`, names are counted by their feature, the part
 * before the slash, like `giveaway` for `giveaway/join`.
 */
export function countByName(from: UsageTable, guildId: string | null, kinds: UsageKind[], since: Date, until: Date, limit: number, feature = false) {
  const { table, at } = TABLES[from];
  const name = feature ? Prisma.sql`split_part("name", '/', 1)` : Prisma.sql`"name"`;
  return prisma.$queryRaw<{ name: string; count: number }[]>`
    SELECT ${name} AS "name", sum("count")::int AS "count"
    FROM ${table}
    WHERE ${at} >= ${since} AND ${at} < ${until} AND "kind"::text = ANY(${kinds}::text[]) ${inServer(guildId)}
    GROUP BY 1
    ORDER BY 2 DESC, 1
    LIMIT ${limit}`;
}

/** The servers that used the bot most between two times, with how often. */
export function countByServer(from: UsageTable, kinds: UsageKind[], since: Date, until: Date, limit: number) {
  const { table, at } = TABLES[from];
  return prisma.$queryRaw<{ name: string; count: number }[]>`
    SELECT "guildId" AS "name", sum("count")::int AS "count"
    FROM ${table}
    WHERE ${at} >= ${since} AND ${at} < ${until} AND "kind"::text = ANY(${kinds}::text[])
    GROUP BY 1
    ORDER BY 2 DESC, 1
    LIMIT ${limit}`;
}

/** The members of a server who used the bot most from a day on, with how often. */
export const countByMember = (guildId: string, since: Date, limit: number) =>
  prisma.$queryRaw<{ name: string; count: number }[]>`
    SELECT "userId" AS "name", sum("count")::int AS "count"
    FROM "UsageMember"
    WHERE "guildId" = ${guildId} AND "day" >= ${since}
    GROUP BY 1
    ORDER BY 2 DESC, 1
    LIMIT ${limit}`;

/** The first day anything was counted, for a server or for all, or null before then. */
export const firstUsageDay = async (guildId: string | null) =>
  (await prisma.usageDay.findFirst({ where: guildId === null ? {} : { guildId }, orderBy: { day: 'asc' }, select: { day: true } }))?.day ?? null;
