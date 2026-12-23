import { loadOrMake } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { GuildModmail, ModmailMessage, ModmailTalk, Prisma } from 'generated/prisma/client';

export type { GuildModmail, ModmailMessage, ModmailTalk };

// Settings

type ModmailChanges = Partial<Omit<GuildModmail, 'guildId' | 'createdAt' | 'updatedAt'>>;

export const getGuildModmail = async (guildId: string) => prisma.guildModmail.findUnique({ where: { guildId } });

/** The server's modmail settings, made with no channel if there are none yet, so nobody can write until one is picked. */
export async function getOrCreateGuildModmail(guildId: string) {
  await ensureGuild(guildId);
  return loadOrMake(() => prisma.guildModmail.upsert({ where: { guildId }, update: {}, create: { guildId } }));
}

export const updateGuildModmail = async (guildId: string, data: ModmailChanges) => prisma.guildModmail.update({ where: { guildId }, data });

/** Save all settings at once, unless they were changed since they were loaded. Whether they were saved. */
export const saveGuildModmail = async (guildId: string, data: ModmailChanges, loadedAt: Date) =>
  (await prisma.guildModmail.updateMany({ where: { guildId, updatedAt: loadedAt }, data })).count > 0;

/** Remove the settings. Open conversations go on until they're closed. */
export const deleteGuildModmail = async (guildId: string) => prisma.guildModmail.deleteMany({ where: { guildId } });

/** The settings of every server that takes modmail. */
export const getActiveModmail = async () => prisma.guildModmail.findMany({ where: { enabled: true, channelId: { not: null } } });

/** Take a deleted role out of the ones pinged. */
export async function removeModmailPingRole(guildId: string, roleId: string) {
  const config = await prisma.guildModmail.findUnique({ where: { guildId }, select: { pingRoleIds: true } });
  if (!config?.pingRoleIds.includes(roleId)) return;
  await prisma.guildModmail.update({ where: { guildId }, data: { pingRoleIds: config.pingRoleIds.filter((id) => id !== roleId) } });
}

// Conversations

/** Take the next conversation number of a server. A number is never given out twice, also when starting the conversation fails after. */
export async function takeTalkNumber(guildId: string): Promise<number> {
  await ensureGuild(guildId);
  const { modmailCount } = await prisma.guild.update({ where: { guildId }, data: { modmailCount: { increment: 1 } }, select: { modmailCount: true } });
  return modmailCount;
}

export const createTalk = async (data: Pick<ModmailTalk, 'id' | 'guildId' | 'number' | 'userId' | 'channelId' | 'threadId' | 'startedById' | 'claimedById'>) =>
  prisma.modmailTalk.create({ data });

export const getTalk = async (id: string) => prisma.modmailTalk.findUnique({ where: { id } });

/** The conversation of one of some threads, as a button can be on the message a thread was started on, or in the thread. */
export const getTalkByThread = async (...threadIds: string[]) => prisma.modmailTalk.findFirst({ where: { threadId: { in: threadIds } } });

/** Someone's open conversations, one per server at most, the one with the newest message first. */
export const getOpenTalks = async (userId: string) => prisma.modmailTalk.findMany({ where: { userId, status: 'open' }, orderBy: { lastActivityAt: 'desc' } });

export const getOpenTalk = async (guildId: string, userId: string) => prisma.modmailTalk.findFirst({ where: { guildId, userId, status: 'open' } });

export const updateTalk = async (id: string, data: Prisma.ModmailTalkUpdateInput) => prisma.modmailTalk.update({ where: { id }, data });

/** Close a conversation, unless it's closed already, so only one of two at once goes on to tell everyone. Null if it was. */
export async function markTalkClosed(id: string, closedById: string | null, closeReason: string | null): Promise<ModmailTalk | null> {
  const { count } = await prisma.modmailTalk.updateMany({
    where: { id, status: 'open' },
    data: { status: 'closed', closedAt: new Date(), closedById, closeReason, warnedAt: null },
  });
  return count > 0 ? getTalk(id) : null;
}

/** Delete a conversation that couldn't be started after all. */
export const deleteTalk = async (id: string) => prisma.modmailTalk.deleteMany({ where: { id } });

/** How many conversations someone had with a server before. */
export const countTalks = async (guildId: string, userId: string) => prisma.modmailTalk.count({ where: { guildId, userId } });

/** The threads of all open conversations, to tell their messages apart without asking the database for every message. */
export const getOpenTalkThreadIds = async () =>
  (await prisma.modmailTalk.findMany({ where: { status: 'open' }, select: { threadId: true } })).map((talk) => talk.threadId);

/** Open conversations started in a channel. */
export const getOpenTalksIn = async (channelId: string) => prisma.modmailTalk.findMany({ where: { channelId, status: 'open' } });

/** Save the rating of a conversation, unless it already has one. Returns whether it was saved. */
export const rateTalk = async (id: string, rating: number) =>
  (await prisma.modmailTalk.updateMany({ where: { id, rating: null }, data: { rating } })).count > 0;

/** Open conversations without a message since the given time, on servers that close inactive ones, with the hours they do it after. */
export async function getInactiveTalks(since: Date): Promise<{ talk: ModmailTalk; hours: number }[]> {
  const talks = await prisma.modmailTalk.findMany({
    where: { status: 'open', lastActivityAt: { lt: since }, guild: { modmail: { autoCloseHours: { not: null } } } },
    include: { guild: { select: { modmail: { select: { autoCloseHours: true } } } } },
  });
  return talks.flatMap(({ guild, ...talk }) => (guild.modmail?.autoCloseHours ? [{ talk, hours: guild.modmail.autoCloseHours }] : []));
}

// Messages

/** Save which message became which, and that the conversation is active, which takes back a warning. */
export async function recordTalkMessage({ talkId, fromMember, ...ids }: Omit<ModmailMessage, 'createdAt'>, at: Date) {
  await prisma.$transaction([
    prisma.modmailMessage.create({ data: { talkId, fromMember, ...ids } }),
    prisma.modmailTalk.update({ where: { id: talkId }, data: { lastActivityAt: at, warnedAt: null } }),
    ...(fromMember ? [] : [prisma.modmailTalk.updateMany({ where: { id: talkId, firstResponseAt: null }, data: { firstResponseAt: at } })]),
  ]);
}

export const getMessageByDm = async (dmMessageId: string) => prisma.modmailMessage.findUnique({ where: { dmMessageId }, include: { talk: true } });

export const getMessageInThread = async (threadMessageId: string) => prisma.modmailMessage.findUnique({ where: { threadMessageId }, include: { talk: true } });

/** Which of some DMs were already sent on. */
export const getSentDmIds = async (dmMessageIds: string[]) =>
  new Set(
    (await prisma.modmailMessage.findMany({ where: { dmMessageId: { in: dmMessageIds } }, select: { dmMessageId: true } })).map((sent) => sent.dmMessageId),
  );

export const forgetTalkMessages = async (threadMessageIds: string[]) =>
  prisma.modmailMessage.deleteMany({ where: { threadMessageId: { in: threadMessageIds } } });

// Blocks

export const isBlocked = async (guildId: string, userId: string) =>
  (await prisma.modmailBlock.findUnique({ where: { guildId_userId: { guildId, userId } } })) !== null;

/** The servers that blocked someone. */
export const getBlockingGuildIds = async (userId: string) =>
  new Set((await prisma.modmailBlock.findMany({ where: { userId }, select: { guildId: true } })).map((block) => block.guildId));

/** Block someone. Whether they weren't already. */
export async function blockFromModmail(guildId: string, userId: string, byId: string): Promise<boolean> {
  await ensureGuild(guildId);
  return (await prisma.modmailBlock.createMany({ data: [{ guildId, userId, byId }], skipDuplicates: true })).count > 0;
}

/** Whether they were blocked. */
export const unblockFromModmail = async (guildId: string, userId: string) => (await prisma.modmailBlock.deleteMany({ where: { guildId, userId } })).count > 0;

/** A page of the members a server blocked, newest first, and how many there are. */
export async function listModmailBlocks(guildId: string, skip: number, take: number) {
  const [blocks, total] = await Promise.all([
    prisma.modmailBlock.findMany({ where: { guildId }, orderBy: { createdAt: 'desc' }, skip, take }),
    prisma.modmailBlock.count({ where: { guildId } }),
  ]);
  return { blocks, total };
}
