import { prisma } from 'database/index';

import type { GuildCounting, Prisma } from 'generated/prisma/client';
import { RecentCache } from 'utility/cache';
import { isMilestone, type CountingEvent, type CountingState } from 'utility/counting/rules';

/**
 * The channel each server counts in while its game is on, or null, so the messages sent, edited and deleted everywhere else don't each
 * ask the database. Forgotten whenever a game is made, changed or deleted.
 */
const countingChannels = new RecentCache<string | null>(10_000);

/** The channel a server counts in, or null if it has no game or it's off. */
export const getCountingChannelId = (guildId: string) =>
  countingChannels.get(guildId, async () => {
    const counting = await prisma.guildCounting.findUnique({ where: { guildId }, select: { enabled: true, channelId: true } });
    return counting?.enabled ? counting.channelId : null;
  });

/** Forget a server's counting channel, once its game changed outside the functions here, like with its channel or the server deleted. */
export const forgetCountingChannel = (guildId: string) => countingChannels.forget(guildId);

/** Forget every server's counting channel, when it isn't known which changed. */
export const forgetCountingChannels = () => countingChannels.clear();

/** Get the counting configuration for a guild. */
export const getCounting = async (guildId: string) =>
  prisma.guildCounting.findUnique({
    where: { guildId },
  });

/** Get the counting configurations of all guilds. */
export const getAllCountings = async () => prisma.guildCounting.findMany();

/** Create a guild's counting configuration. `lastCheckedMessageId` is where checking starts, so older messages are left alone. */
export const createCounting = async (
  guildId: string,
  data: Pick<GuildCounting, 'channelId' | 'maxLives' | 'livesLeft' | 'regenerateLives' | 'allowMath' | 'lastCheckedMessageId'> &
    Partial<Pick<GuildCounting, 'enabled' | 'milestoneReactions' | 'publicLeaderboard'>>,
) => {
  const counting = await prisma.guildCounting.create({
    data: { guildId, ...data },
  });
  forgetCountingChannel(guildId);
  return counting;
};

/** Update the counting configuration for a guild. */
export const updateCounting = async (guildId: string, query: Partial<Omit<GuildCounting, 'guildId'>>) => {
  const counting = await prisma.guildCounting.update({
    where: { guildId },
    data: query,
  });
  forgetCountingChannel(guildId);
  return counting;
};

/** Reset the counting configuration for a guild. */
export const resetCounting = async (guildId: string) => {
  const counting = await prisma.guildCounting.delete({
    where: { guildId },
  });
  forgetCountingChannel(guildId);
  return counting;
};

/**
 * Save the counting state and record what happened for the stats, together, but only if no other message was checked since the state was read.
 * @param events What happened, in order: counted numbers go into the current run, resets end it.
 * @returns Whether it was saved. False means the state changed in between and nothing was saved.
 */
export const saveCountingProgress = async (
  guildId: string,
  channelId: string,
  previousCheckedMessageId: string | null,
  state: CountingState,
  events: CountingEvent[],
) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.guildCounting.updateMany({
      where: { guildId, lastCheckedMessageId: previousCheckedMessageId },
      data: state,
    });
    if (count === 0) return false;
    if (events.length === 0) return true;

    let run = await tx.countingRun.findFirst({ where: { guildId, endedAt: null }, orderBy: { id: 'desc' } });
    const entries: Prisma.CountingEntryCreateManyInput[] = [];
    const users = new Map<string, { counted: number; mistakes: number; lastCountedAt: Date | null }>();
    const userStats = (userId: string) => {
      const stats = users.get(userId) ?? { counted: 0, mistakes: 0, lastCountedAt: null };
      users.set(userId, stats);
      return stats;
    };

    for (const event of events) {
      if (event.type === 'count') {
        // Counting 1 starts a new run. Without an ongoing run otherwise, like for games from before tracking, its start is unknown
        if (event.number === 1 || !run) {
          if (run) await tx.countingRun.update({ where: { id: run.id }, data: { endedAt: event.at } });
          run = await tx.countingRun.create({
            data: event.number === 1 ? { guildId, startedAt: event.at } : { guildId, trackedFrom: event.number, trackedAt: event.at },
          });
        }
        // Only milestones are looked back at, so the other numbers aren't kept, as a busy game counts thousands
        if (isMilestone(event.number)) {
          entries.push({ runId: run.id, guildId, number: event.number, userId: event.userId, channelId, messageId: event.messageId, countedAt: event.at });
        }
        const stats = userStats(event.userId);
        stats.counted++;
        stats.lastCountedAt = event.at;
      } else if (event.type === 'mistake') {
        userStats(event.userId).mistakes++;
      } else if (run) {
        await tx.countingRun.update({ where: { id: run.id }, data: { endedAt: event.at, endedByUserId: event.userId, finalNumber: event.number } });
        run = null;
      }
    }

    if (entries.length > 0) await tx.countingEntry.createMany({ data: entries });
    for (const [userId, stats] of users) {
      await tx.countingUser.upsert({
        where: { guildId_userId: { guildId, userId } },
        create: { guildId, userId, ...stats },
        update: {
          counted: { increment: stats.counted },
          mistakes: { increment: stats.mistakes },
          ...(stats.lastCountedAt && { lastCountedAt: stats.lastCountedAt }),
        },
      });
    }
    return true;
  });
