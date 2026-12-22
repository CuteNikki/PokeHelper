import { loadOrMake } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { GuildLogs } from 'generated/prisma/client';
import { CHANNEL_FIELDS, type LogGroup } from 'utility/logs/events';

export type { GuildLogs };

export const getGuildLogs = async (guildId: string) => prisma.guildLogs.findUnique({ where: { guildId } });

/** The server's log settings, made with everything turned on and no channels if there are none yet. */
export async function getOrCreateGuildLogs(guildId: string) {
  await ensureGuild(guildId);
  return loadOrMake(() => prisma.guildLogs.upsert({ where: { guildId }, update: {}, create: { guildId } }));
}

export const updateGuildLogs = async (guildId: string, data: Partial<Omit<GuildLogs, 'guildId' | 'createdAt' | 'updatedAt'>>) =>
  prisma.guildLogs.update({ where: { guildId }, data });

/** Set the channel of a group of logs, which turns it on if it was off, as a channel can't be picked for it then. */
export const setLogGroupChannel = async (guildId: string, group: LogGroup, channelId: string | null) =>
  prisma.$transaction(async (tx) => {
    const { disabledGroups } = await tx.guildLogs.findUniqueOrThrow({ where: { guildId }, select: { disabledGroups: true } });
    return tx.guildLogs.update({
      where: { guildId },
      data: { [CHANNEL_FIELDS[group]]: channelId, disabledGroups: disabledGroups.filter((entry) => entry !== group) },
    });
  });

/** Save all settings at once, unless they were changed since they were loaded. Whether they were saved. */
export const saveGuildLogs = async (guildId: string, data: Partial<Omit<GuildLogs, 'guildId' | 'createdAt' | 'updatedAt'>>, loadedAt: Date) =>
  (await prisma.guildLogs.updateMany({ where: { guildId, updatedAt: loadedAt }, data })).count > 0;

/** Turn a log event on or off in the database itself, so two quick toggles can't undo each other by each writing the whole list. */
export async function setLogEventEnabled(guildId: string, event: string, on: boolean) {
  await getOrCreateGuildLogs(guildId);
  return on
    ? prisma.$executeRaw`UPDATE "GuildLogs" SET "disabledEvents" = array_remove("disabledEvents", ${event}), "updatedAt" = now() WHERE "guildId" = ${guildId}`
    : prisma.$executeRaw`UPDATE "GuildLogs" SET "disabledEvents" = array_append("disabledEvents", ${event}), "updatedAt" = now()
        WHERE "guildId" = ${guildId} AND NOT (${event} = ANY("disabledEvents"))`;
}

export const deleteGuildLogs = async (guildId: string) => prisma.guildLogs.deleteMany({ where: { guildId } });
