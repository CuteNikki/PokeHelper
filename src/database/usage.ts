import type { UsageKind } from 'generated/prisma/client';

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
