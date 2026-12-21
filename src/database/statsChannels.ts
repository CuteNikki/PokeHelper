import { prisma } from 'database/index';

import type { StatsChannel, StatsKind } from 'generated/prisma/client';

import { recordChange } from 'utility/history';

export type { StatsChannel, StatsKind };

export const getStatsChannel = async (id: string) => prisma.statsChannel.findUnique({ where: { id } });

export const getStatsChannelByChannel = async (channelId: string) => prisma.statsChannel.findUnique({ where: { channelId } });

/** A server's stats channels, in the order they were made. */
export const getStatsChannels = async (guildId: string) => prisma.statsChannel.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } });

export const countStatsChannels = async (guildId: string) => prisma.statsChannel.count({ where: { guildId } });

/** The stats channels of every server that keeps them up to date, for the job that does. */
export const getActiveStatsChannels = async () =>
  prisma.statsChannel.findMany({ where: { guild: { statsChannelsEnabled: true } }, orderBy: { createdAt: 'asc' } });

/** Note a channel the bot made as a stats channel. */
export async function createStatsChannel(guildId: string, data: { channelId: string; kind: StatsKind; roleId: string | null; name: string }, item: string) {
  const row = await prisma.statsChannel.create({ data: { ...data, guildId } });
  recordChange({ guildId, area: 'stats-channels', action: 'created', item });
  return row;
}

export const updateStatsChannel = async (id: string, data: Partial<Pick<StatsChannel, 'kind' | 'roleId' | 'name'>>) =>
  prisma.statsChannel.update({ where: { id }, data });

/** Forget a stats channel someone deleted, noted in the history. */
export async function deleteStatsChannel(row: Pick<StatsChannel, 'id' | 'guildId'>, item: string) {
  // It may be gone already, as deleting its channel forgets it too
  await prisma.statsChannel.deleteMany({ where: { id: row.id } });
  recordChange({ guildId: row.guildId, area: 'stats-channels', action: 'deleted', item });
}

/** Forget the stats channel of a channel that was deleted in Discord, if it was one. */
export const forgetStatsChannel = async (channelId: string) => prisma.statsChannel.deleteMany({ where: { channelId } });
