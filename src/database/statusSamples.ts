import { prisma } from 'database/index';

/** One stretch of time, from the database: how many minutes of it have a sample, and their average ping. */
export interface SampleCount {
  start: Date;
  minutes: number;
  ping: number | null;
}

/** Note that the bot is connected this minute. A second time in the same minute changes nothing. */
export const recordSample = async (at: Date, ping: number | null) => prisma.statusSample.createMany({ data: [{ at, ping }], skipDuplicates: true });

/** Forget the samples from before this time. */
export const forgetSamplesBefore = async (before: Date) => prisma.statusSample.deleteMany({ where: { at: { lt: before } } });

/** When the first sample that's still kept was taken, or null when there are none. */
export const firstSample = async () => (await prisma.statusSample.findFirst({ orderBy: { at: 'asc' }, select: { at: true } }))?.at ?? null;

/**
 * The samples since a time and before another, counted in stretches of `seconds` each, counted from midnight UTC. Only
 * stretches with samples are returned.
 */
export async function countSamples(since: Date, before: Date, seconds: number): Promise<SampleCount[]> {
  const rows = await prisma.$queryRaw<{ start: Date; minutes: number; ping: number | null }[]>`
    SELECT date_bin(make_interval(secs => ${seconds}), "at", TIMESTAMP '2000-01-01') AS "start",
           count(*)::int AS "minutes",
           round(avg("ping"))::int AS "ping"
    FROM "StatusSample"
    WHERE "at" >= ${since} AND "at" < ${before}
    GROUP BY 1
    ORDER BY 1`;
  return rows;
}
