import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { GuildWelcome } from 'generated/prisma/client';

export type { GuildWelcome };

export const getGuildWelcome = async (guildId: string) => prisma.guildWelcome.findUnique({ where: { guildId } });

/** The server's welcome and leave settings, made without channels if there are none yet, so nothing is posted until one is picked. */
export async function getOrCreateGuildWelcome(guildId: string) {
  await ensureGuild(guildId);
  return prisma.guildWelcome.upsert({ where: { guildId }, update: {}, create: { guildId } });
}

export const updateGuildWelcome = async (guildId: string, data: Partial<Omit<GuildWelcome, 'guildId' | 'createdAt' | 'updatedAt'>>) =>
  prisma.guildWelcome.update({ where: { guildId }, data });

export const deleteGuildWelcome = async (guildId: string) => prisma.guildWelcome.deleteMany({ where: { guildId } });
