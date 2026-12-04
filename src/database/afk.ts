import { prisma } from 'database/index';
import { ensureUser } from 'database/user';

import type { AfkMention } from 'generated/prisma/client';

export type { AfkMention };

/** Someone's away status: since when, and why if they said. */
export interface AfkStatus {
  since: Date;
  reason: string | null;
}

/** Everyone who is away, by their ID, to load them when the bot starts. */
export async function getAfkUsers(): Promise<Map<string, AfkStatus>> {
  const users = await prisma.user.findMany({ where: { afkSince: { not: null } }, select: { userId: true, afkSince: true, afkReason: true } });
  return new Map(users.map((user) => [user.userId, { since: user.afkSince!, reason: user.afkReason }]));
}

/** Set someone away, or change why while they are, keeping since when. Returns since when they're away. */
export async function setAfk(userId: string, reason: string | null): Promise<Date> {
  await ensureUser(userId);
  const user = await prisma.user.findUniqueOrThrow({ where: { userId }, select: { afkSince: true } });
  const since = user.afkSince ?? new Date();
  await prisma.user.update({ where: { userId }, data: { afkSince: since, afkReason: reason } });
  return since;
}

/**
 * Set someone back, and take the messages that mentioned them meanwhile, newest first, which are forgotten with it.
 * Null if they weren't away, like when two messages of theirs came in at once.
 */
export async function clearAfk(userId: string): Promise<{ status: AfkStatus; mentions: AfkMention[] } | null> {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { userId }, select: { afkSince: true, afkReason: true } });
    if (!user?.afkSince) return null;
    // Only if it's still the same away status, so of two messages at once, only one sets them back
    const { count } = await tx.user.updateMany({ where: { userId, afkSince: user.afkSince }, data: { afkSince: null, afkReason: null } });
    if (count === 0) return null;
    const mentions = await tx.afkMention.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
    await tx.afkMention.deleteMany({ where: { userId } });
    return { status: { since: user.afkSince, reason: user.afkReason }, mentions };
  });
}

/** Note a message that mentioned someone while they're away. Only so many are kept, the oldest going first. */
export async function addAfkMention(mention: Pick<AfkMention, 'userId' | 'authorId' | 'guildId' | 'channelId' | 'messageId'>, keep: number) {
  await prisma.afkMention.create({ data: mention });
  const old = await prisma.afkMention.findMany({ where: { userId: mention.userId }, orderBy: { createdAt: 'desc' }, skip: keep, select: { id: true } });
  if (old.length > 0) await prisma.afkMention.deleteMany({ where: { id: { in: old.map((entry) => entry.id) } } });
}
