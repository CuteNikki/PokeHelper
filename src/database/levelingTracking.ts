import type { Prisma, XpResult } from 'generated/prisma/client';

import { prisma } from 'database/index';

import { DAY, HOUR, MINUTE } from 'utility/duration';

/** The message XP is for. */
export interface MessageSource {
  messageId: string;
  channelId: string;
  sentAt: Date;
}

/** The minute in voice XP is for, by when it ended. */
export interface VoiceSource {
  channelId: string;
  until: Date;
}

export type XpSource = MessageSource | VoiceSource;

interface Outcome {
  guildId: string;
  userId: string;
  result: XpResult;
  /** Before and after multipliers. */
  baseXp: number;
  xp: number;
}

export type TrackedMessage = Outcome & MessageSource;
export type TrackedVoiceMinute = Outcome & VoiceSource;

/** How long after a stretch in voice another minute still belongs to it, so a check that comes late doesn't start a new one. */
const STRETCH_GAP = 2.5 * MINUTE;

const startOf = (time: Date, length: number) => new Date(Math.floor(time.getTime() / length) * length);

type DayCounts = Partial<Record<'messages' | 'counted' | 'cooldown' | 'voiceMinutes' | 'voiceCounted' | 'baseXp' | 'xp', number>>;

function addToDay({ guildId, userId }: Outcome, at: Date, counts: DayCounts) {
  const day = startOf(at, DAY);
  return prisma.levelingDay.upsert({
    where: { guildId_day_userId: { guildId, day, userId } },
    create: { guildId, day, userId, ...counts },
    update: Object.fromEntries(Object.entries(counts).map(([column, count]) => [column, { increment: count }])),
  });
}

/** Note a message that earned XP and add it to its day, to run in one transaction with the XP. */
export const noteMessage = (message: TrackedMessage): Prisma.PrismaPromise<unknown>[] => [
  prisma.levelingMessage.create({ data: message }),
  addToDay(message, message.sentAt, { messages: 1, counted: 1, baseXp: message.baseXp, xp: message.xp }),
];

/**
 * Note a minute in voice and add it to its day, to run in one transaction. It goes on with the stretch before it if that was in the same
 * channel, with the same result and in the same hour.
 */
export function noteVoiceMinute({ until, ...minute }: TrackedVoiceMinute): Prisma.PrismaPromise<unknown>[] {
  const from = new Date(until.getTime() - MINUTE);
  const { guildId, userId, channelId, result, baseXp, xp } = minute;
  // Times go in as text, as a timestamp without a time zone then takes the UTC time as it's written
  const [start, end, hour, latest] = [from, until, startOf(from, HOUR), new Date(until.getTime() - STRETCH_GAP)].map((time) => time.toISOString());
  return [
    prisma.$executeRaw`
      WITH "continued" AS (
        UPDATE "LevelingVoice" SET "to" = ${end}::timestamp(3), "minutes" = "minutes" + 1, "baseXp" = "baseXp" + ${baseXp}, "xp" = "xp" + ${xp}
        WHERE "id" = (
          SELECT "id" FROM "LevelingVoice"
          WHERE "userId" = ${userId} AND "guildId" = ${guildId} AND "from" >= ${hour}::timestamp(3) AND "to" >= ${latest}::timestamp(3)
            AND "channelId" = ${channelId} AND "result" = ${result}::"XpResult"
          ORDER BY "from" DESC LIMIT 1
        )
        RETURNING 1
      )
      INSERT INTO "LevelingVoice" ("guildId", "userId", "channelId", "from", "to", "minutes", "result", "baseXp", "xp")
      SELECT ${guildId}, ${userId}, ${channelId}, ${start}::timestamp(3), ${end}::timestamp(3), 1, ${result}::"XpResult", ${baseXp}, ${xp}
      WHERE NOT EXISTS (SELECT 1 FROM "continued")`,
    addToDay(minute, from, { voiceMinutes: 1, voiceCounted: result === 'counted' ? 1 : 0, baseXp, xp }),
  ];
}

/** Note a minute in voice that didn't earn XP. */
export const saveVoiceMinute = (minute: TrackedVoiceMinute) => prisma.$transaction(noteVoiceMinute(minute));

const column = <T>(messages: TrackedMessage[], pick: (message: TrackedMessage) => T) => messages.map(pick);

/**
 * Note messages that didn't earn XP and add them to their days, all with one query, so trying it again after it failed counts nothing
 * twice. Ones from servers that turned leveling off or deleted their data meanwhile are left out.
 */
export const saveMessages = (messages: TrackedMessage[]) => prisma.$executeRaw`
  WITH "added" AS (
    INSERT INTO "LevelingMessage" ("messageId", "guildId", "userId", "channelId", "sentAt", "result", "baseXp", "xp")
    SELECT m, g, u, c, s::timestamp(3), r::"XpResult", 0, 0
    FROM unnest(${column(messages, (message) => message.messageId)}::text[], ${column(messages, (message) => message.guildId)}::text[],
                ${column(messages, (message) => message.userId)}::text[], ${column(messages, (message) => message.channelId)}::text[],
                ${column(messages, (message) => message.sentAt.toISOString())}::text[],
                ${column(messages, (message) => message.result)}::text[]) AS t(m, g, u, c, s, r)
    JOIN "GuildLeveling" ON "GuildLeveling"."guildId" = g AND "GuildLeveling"."enabled"
    ON CONFLICT ("messageId") DO NOTHING
    RETURNING "guildId", "userId", "sentAt", "result"
  )
  INSERT INTO "LevelingDay" ("guildId", "day", "userId", "messages", "cooldown")
  SELECT "guildId", date_trunc('day', "sentAt"), "userId", COUNT(*)::int, (COUNT(*) FILTER (WHERE "result" = 'cooldown'))::int
  FROM "added" GROUP BY 1, 2, 3 ORDER BY 1, 2, 3
  ON CONFLICT ("guildId", "day", "userId") DO UPDATE
  SET "messages" = "LevelingDay"."messages" + EXCLUDED."messages", "cooldown" = "LevelingDay"."cooldown" + EXCLUDED."cooldown"`;

let trackedSince: Date | undefined;

/**
 * The start of the first day that's noted from beginning to end, or null before there is one. Weeks and months from before it aren't
 * complete in the days. Remembered once it's known, as it can't change, except when the oldest days are deleted.
 */
export async function getTrackedSince(): Promise<Date | null> {
  if (trackedSince) return trackedSince;
  const { _min } = await prisma.levelingDay.aggregate({ _min: { day: true } });
  // The bot can have started noting in the middle of the first one
  if (_min.day) trackedSince = new Date(_min.day.getTime() + DAY);
  return trackedSince ?? null;
}

/** Forget single messages and time in voice from before a time. The days stay. */
export const forgetTrackedBefore = (before: Date) =>
  prisma.$transaction([
    prisma.levelingMessage.deleteMany({ where: { sentAt: { lt: before } } }),
    prisma.levelingVoice.deleteMany({ where: { from: { lt: before } } }),
  ]);
