import type { SlotContent } from 'api/types';

import { isUniqueViolation } from 'database/errors';
import { prisma } from 'database/index';
import { withJson } from 'database/json';

import { type ReactionRoleMenu, type RoleMenuStyle } from 'generated/prisma/client';

import { RecentCache } from 'utility/cache';
import { recordChange } from 'utility/history';

// Roles are listed in the order they were added, which is the order of their buttons
const withRoles = { roles: { orderBy: { createdAt: 'asc' } } } as const;

export type RoleMenu = NonNullable<Awaited<ReturnType<typeof getRoleMenu>>>;

export const getRoleMenu = async (id: string) => prisma.reactionRoleMenu.findUnique({ where: { id }, include: withRoles });

export const getRoleMenuByMessageId = async (messageId: string) => prisma.reactionRoleMenu.findUnique({ where: { messageId }, include: withRoles });

/** Whether saving a menu failed as its message already has another menu, like one set up at the same moment. */
export const isMessageTaken = isUniqueViolation;

export const getRoleMenus = async (guildId: string) =>
  prisma.reactionRoleMenu.findMany({ where: { guildId }, include: withRoles, orderBy: { createdAt: 'asc' } });

export const countRoleMenus = async (guildId: string) => prisma.reactionRoleMenu.count({ where: { guildId } });

/**
 * The messages with reaction menus, by server, so reactions on any other message are skipped without asking the database. Forgotten when a
 * menu is created or changed. A message a menu has left may stay in it a while, which only costs a lookup that finds nothing.
 */
const reactionMenuMessages = new RecentCache<Set<string>>(1000);

/** Whether a message may have a reaction menu, to look it up with {@link getRoleMenuByMessageId}. */
export const mayHaveReactionMenu = async (guildId: string, messageId: string) =>
  (
    await reactionMenuMessages.get(guildId, async () => {
      const menus = await prisma.reactionRoleMenu.findMany({ where: { guildId, style: 'reactions', messageId: { not: null } }, select: { messageId: true } });
      return new Set(menus.map((menu) => menu.messageId!));
    })
  ).has(messageId);

/** Create a menu. One on a message that's already there starts on it right away, the bot's own is posted once it has roles. */
export async function createRoleMenu(
  guildId: string,
  name: string,
  at: { channelId: string; style: RoleMenuStyle } | { channelId: string; messageId: string },
) {
  const menu = await prisma.reactionRoleMenu.create({
    data: { guildId, name, ...at, ...('messageId' in at && { style: 'reactions', ownMessage: false }) },
    include: withRoles,
  });
  reactionMenuMessages.forget(guildId);
  recordChange({ guildId, area: 'role-menus', action: 'created', item: name });
  return menu;
}

export async function updateRoleMenu(
  id: string,
  data: Partial<Omit<ReactionRoleMenu, 'id' | 'guildId' | 'style' | 'ownMessage' | 'message'> & { message: SlotContent }>,
) {
  const menu = await prisma.reactionRoleMenu.update({ where: { id }, data: withJson(data), include: withRoles });
  reactionMenuMessages.forget(menu.guildId);
  return menu;
}

export async function deleteRoleMenu(id: string) {
  const menu = await prisma.reactionRoleMenu.delete({ where: { id } });
  recordChange({ guildId: menu.guildId, area: 'role-menus', action: 'deleted', item: menu.name });
  return menu;
}

/** What can be changed of a menu all at once. Its message is moved and posted on its own. */
export type RoleMenuChanges = Pick<ReactionRoleMenu, 'name' | 'enabled' | 'singleChoice' | 'removeOnUnreact' | 'requiredRoleIds'> & {
  /** Left as it is without one, as the message may not be the bot's. */
  message?: SlotContent;
  roles: Pick<RoleMenu['roles'][number], 'roleId' | 'emoji'>[];
};

/**
 * Save all settings of a menu at once, unless they were changed since they were loaded.
 * @param isCurrent Whether the saved menu is still the one that was loaded.
 * @returns Whether it was saved.
 */
export const saveRoleMenu = async (id: string, { roles, ...columns }: RoleMenuChanges, isCurrent: (menu: RoleMenu) => boolean) =>
  prisma.$transaction(async (tx) => {
    // One at a time, so two pages can't both find the menu unchanged
    await tx.$queryRaw`SELECT 1 FROM "ReactionRoleMenu" WHERE "id" = ${id} FOR UPDATE`;
    const before = await tx.reactionRoleMenu.findUnique({ where: { id }, include: withRoles });
    if (!before || !isCurrent(before)) return false;

    await tx.reactionRoleMenu.update({ where: { id }, data: withJson(columns) });
    await tx.reactionRole.deleteMany({ where: { menuId: id } });
    // Their order is when they were added, so each is a moment after the one before, and none later than now
    const now = Date.now();
    await tx.reactionRole.createMany({
      data: roles.map(({ roleId, emoji }, index) => ({ menuId: id, roleId, emoji, createdAt: new Date(now - roles.length + index) })),
    });
    return true;
  });

/** Forget the posts of menus whose messages were deleted, so their panels say they aren't posted. */
export const forgetRoleMenuMessages = async (messageIds: string[]) =>
  prisma.reactionRoleMenu.updateMany({ where: { messageId: { in: messageIds } }, data: { messageId: null } });

/** Set the emoji of a role in a menu, adding the role if it isn't in there yet, or remove the role with null. */
export async function setRoleMenuRole(menuId: string, roleId: string, emoji: string | null) {
  if (emoji === null) return prisma.reactionRole.deleteMany({ where: { menuId, roleId } });
  // In one step, so two quick saves can't add the role twice
  return prisma.reactionRole.upsert({ where: { menuId_roleId: { menuId, roleId } }, create: { menuId, roleId, emoji }, update: { emoji } });
}

/**
 * Take a deleted role out of every menu of a guild, from its roles and its required roles. A menu whose last required role is deleted is
 * turned off, as without required roles anyone could pick from it.
 * @returns The IDs of the menus that had the role.
 */
export async function removeRoleFromMenus(guildId: string, roleId: string): Promise<string[]> {
  const menus = await prisma.reactionRoleMenu.findMany({
    where: { guildId, OR: [{ roles: { some: { roleId } } }, { requiredRoleIds: { has: roleId } }] },
  });

  await prisma.$transaction([
    prisma.reactionRole.deleteMany({ where: { roleId, roleMenu: { guildId } } }),
    ...menus
      .filter((menu) => menu.requiredRoleIds.includes(roleId))
      .map((menu) => {
        const requiredRoleIds = menu.requiredRoleIds.filter((id) => id !== roleId);
        return prisma.reactionRoleMenu.update({ where: { id: menu.id }, data: { requiredRoleIds, ...(requiredRoleIds.length === 0 && { enabled: false }) } });
      }),
  ]);

  return menus.map((menu) => menu.id);
}

/**
 * Give the roles that have a deleted emoji another one, in every menu of a guild, as Discord doesn't take buttons with it anymore.
 * @param isDeleted Whether an emoji, as it's saved, is the deleted one.
 * @returns The IDs of the menus that had it.
 */
export async function replaceRoleMenuEmoji(guildId: string, isDeleted: (emoji: string) => boolean, replacement: string): Promise<string[]> {
  const roles = (await prisma.reactionRole.findMany({ where: { roleMenu: { guildId } } })).filter((role) => isDeleted(role.emoji));
  if (roles.length === 0) return [];
  await prisma.reactionRole.updateMany({ where: { id: { in: roles.map((role) => role.id) } }, data: { emoji: replacement } });
  return [...new Set(roles.map((role) => role.menuId))];
}
