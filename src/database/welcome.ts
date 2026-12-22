import { loadOrMake } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { JoinRoles, Prisma, WelcomeKind, WelcomeMessage as WelcomeMessageRow } from 'generated/prisma/client';

import { KeyedQueue } from 'utility/queue';
import { asWelcomeContent, type WelcomeContent } from 'utility/welcome/content';

export type { JoinRoles, WelcomeKind };

/** A welcome or leave message, with the default one while its content wasn't changed. */
export type WelcomeMessage = Omit<WelcomeMessageRow, 'content'> & { content: WelcomeContent };

/** A server's welcome and leave messages, by their kind. */
export type WelcomeMessages = Record<WelcomeKind, WelcomeMessage>;

/** The roles members and bots get when they join, with none until they're picked. */
export type JoinRoleIds = Pick<JoinRoles, 'enabled' | 'memberRoleIds' | 'botRoleIds'>;

/** Everything set up in /welcome-config: the two messages and the join roles, and whether they're on at all. */
export type WelcomeConfig = WelcomeMessages & { joinRoles: JoinRoleIds };

const NO_JOIN_ROLES: JoinRoleIds = { enabled: true, memberRoleIds: [], botRoleIds: [] };

const withContent = (row: WelcomeMessageRow): WelcomeMessage => ({ ...row, content: asWelcomeContent(row.content) });
// Plain data, which Prisma's type for JSON can't tell from an interface
const json = (content: WelcomeContent) => content as unknown as Prisma.InputJsonObject;

export async function getWelcomeMessage(guildId: string, kind: WelcomeKind): Promise<WelcomeMessage | null> {
  const row = await prisma.welcomeMessage.findUnique({ where: { guildId_kind: { guildId, kind } } });
  return row && withContent(row);
}

/** Whether anything of /welcome-config is saved, so there's something to reset. */
export async function hasWelcomeConfig(guildId: string) {
  const [messages, joinRoles] = await Promise.all([prisma.welcomeMessage.count({ where: { guildId } }), prisma.joinRoles.count({ where: { guildId } })]);
  return messages + joinRoles > 0;
}

/** A server's join roles, with when they were last changed, which ones that aren't there yet have none of. */
export const getJoinRoles = async (guildId: string): Promise<JoinRoleIds & { updatedAt?: Date }> =>
  (await prisma.joinRoles.findUnique({ where: { guildId }, select: { enabled: true, memberRoleIds: true, botRoleIds: true, updatedAt: true } })) ??
  NO_JOIN_ROLES;

export async function updateJoinRoles(guildId: string, data: Partial<JoinRoleIds>) {
  await ensureGuild(guildId);
  // Members who join while they're off don't get them later, when they're turned back on
  const update = data.enabled ? { ...data, handledUntil: new Date() } : data;
  return prisma.joinRoles.upsert({ where: { guildId }, update, create: { guildId, ...data } });
}

/** The servers' join roles that are on, with when they were last handled, to catch up on members who joined since. */
export const getJoinRolesToCatchUp = async (guildIds: string[]) =>
  prisma.joinRoles.findMany({
    where: { guildId: { in: guildIds }, enabled: true },
    select: { guildId: true, handledUntil: true },
  });

/** Note that everyone who joined until then was handled. Never goes back, as joins can be handled while catching up. */
export const markJoinRolesHandled = async (guildId: string, until: Date) =>
  prisma.joinRoles.updateMany({ where: { guildId, enabled: true, handledUntil: { lt: until } }, data: { handledUntil: until } });

/** Both messages of a server, made without channels if they aren't there yet, so nothing is posted until one is picked. */
export async function getOrCreateWelcomeMessages(guildId: string): Promise<WelcomeMessages> {
  await ensureGuild(guildId);
  const upsert = (kind: WelcomeKind) =>
    loadOrMake(() => prisma.welcomeMessage.upsert({ where: { guildId_kind: { guildId, kind } }, update: {}, create: { guildId, kind } }));
  const [welcome, leave] = await Promise.all([upsert('welcome'), upsert('leave')]);
  return { welcome: withContent(welcome), leave: withContent(leave) };
}

/** Both messages, made if they aren't there yet, and the join roles. */
export async function getOrCreateWelcomeConfig(guildId: string): Promise<WelcomeConfig> {
  const [messages, joinRoles] = await Promise.all([getOrCreateWelcomeMessages(guildId), getJoinRoles(guildId)]);
  return { ...messages, joinRoles };
}

export const updateWelcomeMessage = async (guildId: string, kind: WelcomeKind, data: Partial<Pick<WelcomeMessage, 'enabled' | 'channelId' | 'bots'>>) =>
  prisma.welcomeMessage.update({ where: { guildId_kind: { guildId, kind } }, data });

/** Changes to a message's content, one after another, as each starts from what's saved. */
const contentChanges = new KeyedQueue();

/** Change a part of a message's content, leaving the rest as it is. */
export const changeWelcomeContent = async (guildId: string, kind: WelcomeKind, change: (content: WelcomeContent) => WelcomeContent) =>
  contentChanges.run(`${guildId}:${kind}`, async () => {
    const where = { guildId_kind: { guildId, kind } };
    const { content } = await prisma.welcomeMessage.findUniqueOrThrow({ where });
    return prisma.welcomeMessage.update({ where, data: { content: json(change(asWelcomeContent(content))) } });
  });

/** What can be changed of a message at once. */
export type WelcomeMessageInput = Pick<WelcomeMessage, 'enabled' | 'channelId' | 'bots' | 'content'>;

/**
 * Save both messages at once, unless one was changed since it was loaded, so a page that's been open for a while doesn't undo it.
 * Returns whether they were saved.
 * @param loadedAt When each message was last changed, as it was loaded.
 */
export async function saveWelcomeMessages(
  guildId: string,
  messages: Record<WelcomeKind, WelcomeMessageInput>,
  joinRoles: JoinRoleIds,
  loadedAt: Record<WelcomeKind, Date> & { joinRoles: Date | null },
) {
  const kinds = Object.keys(messages) as WelcomeKind[];
  return prisma
    .$transaction(async (tx) => {
      // Join roles that were there are changed only as they were loaded, and ones that weren't are made only if they still aren't
      const roles = await tx.joinRoles.findUnique({ where: { guildId } });
      if ((roles?.updatedAt.getTime() ?? null) !== (loadedAt.joinRoles?.getTime() ?? null)) throw new OutdatedError();
      const before = roles ?? NO_JOIN_ROLES;
      const isSame =
        before.enabled === joinRoles.enabled &&
        before.memberRoleIds.join() === joinRoles.memberRoleIds.join() &&
        before.botRoleIds.join() === joinRoles.botRoleIds.join();
      // Members who join while they're off don't get them later, when they're turned back on
      const handled = joinRoles.enabled && !before.enabled ? { handledUntil: new Date() } : {};
      if (!isSame) await tx.joinRoles.upsert({ where: { guildId }, update: { ...joinRoles, ...handled }, create: { guildId, ...joinRoles } });
      for (const kind of kinds) {
        const { count } = await tx.welcomeMessage.updateMany({
          where: { guildId, kind, updatedAt: loadedAt[kind] },
          data: { ...messages[kind], content: json(messages[kind].content) },
        });
        // Takes back what was already saved
        if (count === 0) throw new OutdatedError();
      }
      return true;
    })
    .catch((error: unknown) => {
      if (error instanceof OutdatedError) return false;
      throw error;
    });
}

class OutdatedError extends Error {}

/** Forget everything of /welcome-config: both messages and the join roles. */
export const deleteWelcomeConfig = async (guildId: string) =>
  prisma.$transaction([prisma.welcomeMessage.deleteMany({ where: { guildId } }), prisma.joinRoles.deleteMany({ where: { guildId } })]);
