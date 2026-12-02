import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { WelcomeKind, WelcomeMessage } from 'generated/prisma/client';

export type { WelcomeKind, WelcomeMessage };

/** A server's welcome and leave messages, by their kind. */
export type WelcomeMessages = Record<WelcomeKind, WelcomeMessage>;

export const getWelcomeMessage = async (guildId: string, kind: WelcomeKind) => prisma.welcomeMessage.findUnique({ where: { guildId_kind: { guildId, kind } } });

export const hasWelcomeMessages = async (guildId: string) => (await prisma.welcomeMessage.count({ where: { guildId } })) > 0;

/** Both messages of a server, made without channels if they aren't there yet, so nothing is posted until one is picked. */
export async function getOrCreateWelcomeMessages(guildId: string): Promise<WelcomeMessages> {
  await ensureGuild(guildId);
  const upsert = (kind: WelcomeKind) => prisma.welcomeMessage.upsert({ where: { guildId_kind: { guildId, kind } }, update: {}, create: { guildId, kind } });
  const [welcome, leave] = await Promise.all([upsert('welcome'), upsert('leave')]);
  return { welcome, leave };
}

export const updateWelcomeMessage = async (
  guildId: string,
  kind: WelcomeKind,
  data: Partial<Omit<WelcomeMessage, 'guildId' | 'kind' | 'createdAt' | 'updatedAt'>>,
) => prisma.welcomeMessage.update({ where: { guildId_kind: { guildId, kind } }, data });

export const deleteWelcomeMessages = async (guildId: string) => prisma.welcomeMessage.deleteMany({ where: { guildId } });
