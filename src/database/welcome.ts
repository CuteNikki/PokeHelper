import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { JoinRoles, WelcomeKind, WelcomeMessage } from 'generated/prisma/client';

export type { JoinRoles, WelcomeKind, WelcomeMessage };

/** A server's welcome and leave messages, by their kind. */
export type WelcomeMessages = Record<WelcomeKind, WelcomeMessage>;

/** The roles members and bots get when they join, with none until they're picked. */
export type JoinRoleIds = Pick<JoinRoles, 'enabled' | 'memberRoleIds' | 'botRoleIds'>;

/** Everything set up in /welcome-config: the two messages and the join roles. */
export type WelcomeConfig = WelcomeMessages & { joinRoles: JoinRoleIds };

const NO_JOIN_ROLES: JoinRoleIds = { enabled: true, memberRoleIds: [], botRoleIds: [] };

export const getWelcomeMessage = async (guildId: string, kind: WelcomeKind) => prisma.welcomeMessage.findUnique({ where: { guildId_kind: { guildId, kind } } });

/** Whether anything of /welcome-config is saved, so there's something to reset. */
export async function hasWelcomeConfig(guildId: string) {
  const [messages, joinRoles] = await Promise.all([prisma.welcomeMessage.count({ where: { guildId } }), prisma.joinRoles.count({ where: { guildId } })]);
  return messages + joinRoles > 0;
}

export const getJoinRoles = async (guildId: string): Promise<JoinRoleIds> =>
  (await prisma.joinRoles.findUnique({ where: { guildId }, select: { enabled: true, memberRoleIds: true, botRoleIds: true } })) ?? NO_JOIN_ROLES;

export async function updateJoinRoles(guildId: string, data: Partial<JoinRoleIds>) {
  await ensureGuild(guildId);
  // Members who join while they're off don't get them later, when they're turned back on
  const update = data.enabled ? { ...data, handledUntil: new Date() } : data;
  return prisma.joinRoles.upsert({ where: { guildId }, update, create: { guildId, ...data } });
}

/** The servers' join roles that are on, with when they were last handled, to catch up on members who joined since. */
export const getJoinRolesToCatchUp = async (guildIds: string[]) =>
  prisma.joinRoles.findMany({ where: { guildId: { in: guildIds }, enabled: true }, select: { guildId: true, handledUntil: true } });

/** Note that everyone who joined until then was handled. Never goes back, as joins can be handled while catching up. */
export const markJoinRolesHandled = async (guildId: string, until: Date) =>
  prisma.joinRoles.updateMany({ where: { guildId, enabled: true, handledUntil: { lt: until } }, data: { handledUntil: until } });

/** Both messages of a server, made without channels if they aren't there yet, so nothing is posted until one is picked. */
export async function getOrCreateWelcomeMessages(guildId: string): Promise<WelcomeMessages> {
  await ensureGuild(guildId);
  const upsert = (kind: WelcomeKind) => prisma.welcomeMessage.upsert({ where: { guildId_kind: { guildId, kind } }, update: {}, create: { guildId, kind } });
  const [welcome, leave] = await Promise.all([upsert('welcome'), upsert('leave')]);
  return { welcome, leave };
}

/** Both messages, made if they aren't there yet, and the join roles. */
export async function getOrCreateWelcomeConfig(guildId: string): Promise<WelcomeConfig> {
  const [messages, joinRoles] = await Promise.all([getOrCreateWelcomeMessages(guildId), getJoinRoles(guildId)]);
  return { ...messages, joinRoles };
}

export const updateWelcomeMessage = async (
  guildId: string,
  kind: WelcomeKind,
  data: Partial<Omit<WelcomeMessage, 'guildId' | 'kind' | 'createdAt' | 'updatedAt'>>,
) => prisma.welcomeMessage.update({ where: { guildId_kind: { guildId, kind } }, data });

/** Forget everything of /welcome-config: both messages and the join roles. */
export const deleteWelcomeConfig = async (guildId: string) =>
  prisma.$transaction([prisma.welcomeMessage.deleteMany({ where: { guildId } }), prisma.joinRoles.deleteMany({ where: { guildId } })]);
