'use server';

import type { RoleMenuCreateInput, RoleMenuMoveInput, RoleMenuSaveInput, RoleMenusSettings } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { askBot } from '@/lib/action';
import * as bot from '@/lib/bot';

/** Ask the bot to change something. The browser remembers pages it showed, so going back to one would show what it was before. */
async function change<T>(run: (userId: string) => Promise<T>) {
  const result = await askBot(run);
  revalidatePath('/dashboard/[serverId]', 'layout');
  return result;
}

export const saveRoleMenus = async (serverId: string, input: RoleMenusSettings) => change((userId) => bot.putRoleMenus(userId, serverId, input));

export const createRoleMenu = async (serverId: string, input: RoleMenuCreateInput) => change((userId) => bot.postRoleMenu(userId, serverId, input));

export const saveRoleMenu = async (serverId: string, menuId: string, input: RoleMenuSaveInput) =>
  change((userId) => bot.putRoleMenu(userId, serverId, menuId, input));

export const deleteRoleMenu = async (serverId: string, menuId: string) => change((userId) => bot.deleteRoleMenu(userId, serverId, menuId));

export const postRoleMenuAgain = async (serverId: string, menuId: string) => change((userId) => bot.postRoleMenuAgain(userId, serverId, menuId));

export const moveRoleMenu = async (serverId: string, menuId: string, input: RoleMenuMoveInput) =>
  change((userId) => bot.moveRoleMenu(userId, serverId, menuId, input));
