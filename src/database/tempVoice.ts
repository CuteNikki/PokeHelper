import { isUniqueViolation } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { TempVoiceChannel, TempVoiceCreator, TempVoiceSettings } from 'generated/prisma/client';

export type { TempVoiceChannel, TempVoiceCreator, TempVoiceSettings };

// Join-to-create channels

export const getTempVoiceCreator = async (id: string) => prisma.tempVoiceCreator.findUnique({ where: { id } });

export const getTempVoiceCreatorByChannel = async (channelId: string) => prisma.tempVoiceCreator.findUnique({ where: { channelId } });

export const getTempVoiceCreators = async (guildId: string) => prisma.tempVoiceCreator.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } });

/** Every join-to-create channel, for catching up on start. */
export const getAllTempVoiceCreators = async () => prisma.tempVoiceCreator.findMany();

export const countTempVoiceCreators = async (guildId: string) => prisma.tempVoiceCreator.count({ where: { guildId } });

/** Make a channel a join-to-create channel. The server is added to the database first, if it isn't in it yet. */
export async function createTempVoiceCreator(guildId: string, channelId: string) {
  await ensureGuild(guildId);
  return prisma.tempVoiceCreator.create({ data: { guildId, channelId } });
}

export const updateTempVoiceCreator = async (id: string, data: Partial<Pick<TempVoiceCreator, 'channelId' | 'categoryId' | 'namePrefix' | 'enabled'>>) =>
  prisma.tempVoiceCreator.update({ where: { id }, data });

/**
 * Save all of a server's join-to-create channels at once: ones it doesn't have yet are made, and ones that are left out stop being one.
 * Whether they were saved, which they aren't if they were changed since they were loaded.
 */
export async function saveTempVoiceCreators(
  guildId: string,
  creators: Omit<TempVoiceCreator, 'guildId' | 'createdAt' | 'updatedAt'>[],
  loaded: TempVoiceCreator[],
) {
  const stateOf = (list: TempVoiceCreator[]) => list.map(({ id, updatedAt }) => `${id}:${updatedAt.getTime()}`).join();
  try {
    return await prisma.$transaction(async (tx) => {
      // One at a time per server, so two at once can't both make new ones
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`tempvoice:${guildId}`}))`;
      const current = await tx.tempVoiceCreator.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } });
      if (stateOf(current) !== stateOf(loaded)) return false;

      const ids = creators.map(({ id }) => id);
      await tx.tempVoiceCreator.deleteMany({ where: { guildId, id: { notIn: ids } } });
      // A channel can only be one, so ones that swap theirs let go of them first
      for (const { id, channelId } of current) {
        const changed = creators.find((creator) => creator.id === id);
        if (changed && changed.channelId !== channelId) await tx.tempVoiceCreator.update({ where: { id }, data: { channelId: id } });
      }
      // In the order they're listed in, which is by when they were made
      const now = Date.now();
      for (const [index, { id, ...data }] of creators.entries()) {
        if (current.some((creator) => creator.id === id)) await tx.tempVoiceCreator.update({ where: { id }, data });
        else await tx.tempVoiceCreator.create({ data: { ...data, guildId, createdAt: new Date(now + index) } });
      }
      return true;
    });
  } catch (error) {
    // Made one by the command in the meantime
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

/** Stop a channel being a join-to-create channel. The channels made with it stay until they're empty. */
export const deleteTempVoiceCreator = async (id: string) => prisma.tempVoiceCreator.deleteMany({ where: { id } });

/** Forget a join-to-create channel that was deleted. */
export const deleteTempVoiceCreatorByChannel = async (channelId: string) => prisma.tempVoiceCreator.deleteMany({ where: { channelId } });

// Channels people got

export const getTempVoiceChannel = async (channelId: string) => prisma.tempVoiceChannel.findUnique({ where: { channelId } });

/** Every temporary channel, for catching up on start. */
export const getAllTempVoiceChannels = async () => prisma.tempVoiceChannel.findMany({ select: { channelId: true, guildId: true } });

/** The temporary channels of a server. */
export const getGuildTempVoiceChannelIds = async (guildId: string) =>
  (await prisma.tempVoiceChannel.findMany({ where: { guildId }, select: { channelId: true } })).map((row) => row.channelId);

/** Which of these channels are temporary channels. */
export const findTempVoiceChannelIds = async (channelIds: string[]) =>
  new Set((await prisma.tempVoiceChannel.findMany({ where: { channelId: { in: channelIds } }, select: { channelId: true } })).map((row) => row.channelId));

export const getOwnedTempVoiceChannels = async (guildId: string, ownerId: string) => prisma.tempVoiceChannel.findMany({ where: { guildId, ownerId } });

export const createTempVoiceChannel = async (
  data: Pick<TempVoiceChannel, 'channelId' | 'guildId' | 'creatorId' | 'ownerId' | 'namePrefix' | 'locked' | 'hidden' | 'allowed' | 'blocked' | 'moderators'>,
) => prisma.tempVoiceChannel.create({ data });

export const updateTempVoiceChannel = async (
  channelId: string,
  data: Partial<Pick<TempVoiceChannel, 'ownerId' | 'panelMessageId' | 'locked' | 'hidden' | 'allowed' | 'blocked' | 'moderators'>>,
) => prisma.tempVoiceChannel.update({ where: { channelId }, data });

export const deleteTempVoiceChannel = async (channelId: string) => prisma.tempVoiceChannel.deleteMany({ where: { channelId } });

// How people left their last channel

export const getTempVoiceSettings = async (guildId: string, userId: string) =>
  prisma.tempVoiceSettings.findUnique({ where: { guildId_userId: { guildId, userId } } });

export const saveTempVoiceSettings = async (guildId: string, userId: string, data: Omit<TempVoiceSettings, 'guildId' | 'userId' | 'updatedAt'>) =>
  prisma.tempVoiceSettings.upsert({ where: { guildId_userId: { guildId, userId } }, create: { guildId, userId, ...data }, update: data });
