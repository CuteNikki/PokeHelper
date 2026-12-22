import { forgetCountingChannels } from 'database/counting';
import { prisma } from 'database/index';

import { RecentCache } from 'utility/cache';

/** Which servers have a row already, so a command doesn't wait for the database each time to make sure. */
const known = new RecentCache<void>(10_000);

/** Make sure a server has a row, which all its settings and data belong to. Only asks the database the first time. */
export const ensureGuild = (guildId: string): Promise<void> =>
  known.get(guildId, async () => {
    await prisma.guild.createMany({ data: { guildId }, skipDuplicates: true });
  });

/** Forget that a server has a row, once it's deleted. */
export const forgetGuild = (guildId: string) => known.forget(guildId);

/**
 * Mark every guild not in `presentGuildIds` as left, keeping the time it was first marked.
 * @param isOwn Whether a guild would be among the present ones if the bot was on it. Any others belong to another process and are left alone.
 */
export async function markOtherGuildsLeft(presentGuildIds: string[], at: Date, isOwn: (guildId: string) => boolean) {
  const missing = await prisma.guild.findMany({ where: { guildId: { notIn: presentGuildIds }, leftAt: null }, select: { guildId: true } });
  return prisma.guild.updateMany({
    where: { guildId: { in: missing.map((guild) => guild.guildId).filter(isOwn) }, leftAt: null },
    data: { leftAt: at },
  });
}

/** Mark a guild as left, keeping the time it was first marked. */
export const markGuildLeft = async (guildId: string, at: Date) =>
  prisma.guild.updateMany({
    where: { guildId, leftAt: null },
    data: { leftAt: at },
  });

/** Give the guilds that have no row yet one, and return which they were: ones the bot was added to while it wasn't watching. */
export async function addNewGuilds(guildIds: string[]) {
  const existing = new Set((await prisma.guild.findMany({ where: { guildId: { in: guildIds } }, select: { guildId: true } })).map((guild) => guild.guildId));
  const added = guildIds.filter((guildId) => !existing.has(guildId));
  if (added.length > 0) await prisma.guild.createMany({ data: added.map((guildId) => ({ guildId })), skipDuplicates: true });
  return added;
}

/** Unmark guilds the bot is in again, so their data is kept. */
export const clearGuildsLeft = async (guildIds: string[]) =>
  prisma.guild.updateMany({
    where: { guildId: { in: guildIds }, leftAt: { not: null } },
    data: { leftAt: null },
  });

/** Delete the guilds the bot left before `cutoff`, with all their data, out of the ones that are this process's own. */
export async function deleteGuildsLeftBefore(cutoff: Date, isOwn: (guildId: string) => boolean) {
  const left = await prisma.guild.findMany({ where: { leftAt: { lt: cutoff } }, select: { guildId: true } });
  const guildIds = left.map((guild) => guild.guildId).filter(isOwn);
  const ofThem = { where: { guildId: { in: guildIds } } };
  const [deleted] = await prisma.$transaction([
    // The ones found, so what's deleted below is of exactly these, and with leftAt again, so one the bot was added back to meanwhile stays
    prisma.guild.deleteMany({ where: { guildId: { in: guildIds }, leftAt: { lt: cutoff } } }),
    // What isn't tied to the server's row and doesn't go with it by itself, like in deleteGuildData: mentions of people who are away,
    // how much it was used, its history, and what was noted for its members' XP
    prisma.afkMention.deleteMany(ofThem),
    prisma.usageHour.deleteMany(ofThem),
    prisma.usageDay.deleteMany(ofThem),
    prisma.usageMember.deleteMany(ofThem),
    prisma.changeEntry.deleteMany(ofThem),
    prisma.levelingMessage.deleteMany(ofThem),
    prisma.levelingVoice.deleteMany(ofThem),
    prisma.levelingDay.deleteMany(ofThem),
  ]);
  // Which ones isn't known, and it's rare, so all are checked again
  if (deleted.count > 0) {
    known.clear();
    forgetCountingChannels();
  }
  return deleted;
}

/** What a server's leaderboards are called in their address on the website, or null when it's the server's ID. */
export const getLeaderboardAddress = async (guildId: string) =>
  (await prisma.guild.findUnique({ where: { guildId }, select: { leaderboardAddress: true } }))?.leaderboardAddress ?? null;

/** The same for several servers, by their ID, with only the ones that have one. */
export async function getLeaderboardAddresses(guildIds: string[]) {
  const guilds = await prisma.guild.findMany({
    where: { guildId: { in: guildIds }, leaderboardAddress: { not: null } },
    select: { guildId: true, leaderboardAddress: true },
  });
  return new Map(guilds.map(({ guildId, leaderboardAddress }) => [guildId, leaderboardAddress]));
}

export const getGuildIdByAddress = async (leaderboardAddress: string) =>
  (await prisma.guild.findUnique({ where: { leaderboardAddress }, select: { guildId: true } }))?.guildId ?? null;

/** Throws a unique violation when another server has that address. */
export const setLeaderboardAddress = async (guildId: string, leaderboardAddress: string | null) =>
  prisma.guild.update({ where: { guildId }, data: { leaderboardAddress } });
