import { createHash } from 'node:crypto';

import { type Guild, messageLink } from 'discord.js';

import type { Access } from 'api/access';
import { checkPostChannel, checkRoles } from 'api/checks';
import { asBoolean, asFields, asOneOf, asSlotContentInput, asSnowflake, asText, asUniqueList, mapTexts, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { checkedSlotContent } from 'api/slots';
import type {
  ApiErrorCode,
  RoleMenuAnswer,
  RoleMenuCreateAnswer,
  RoleMenuProblem,
  RoleMenusAnswer,
  RoleMenuSettings,
  RoleMenuStatus,
  RoleMenuStyle,
} from 'api/types';
import { customMessagesOf } from 'api/welcome';

import { getFeatureSwitches } from 'database/features';
import { ensureGuild } from 'database/guild';
import { countRoleMenus, createRoleMenu, getRoleMenu, getRoleMenus, isMessageTaken, type RoleMenu, saveRoleMenu } from 'database/roleMenu';

import { MAX_NAME_LENGTH, roleMenuName } from 'settings/roleMenu';

import { parseMessageLink } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { SECOND } from 'utility/duration';
import { MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import { guildTranslate } from 'utility/i18next';
import { HEAD_TEXT_ID } from 'utility/messages/slots';
import { takeBurst } from 'utility/rateLimit';
import {
  deleteRoleMenu,
  MAX_MENU_ROLES,
  MAX_ROLE_MENUS,
  menuPermissions,
  missingMenuReactions,
  moveReactionMenu,
  moveRoleMenu,
  type ReactionTargetProblem,
  reactionTargetProblem,
  setRoleMenusEnabled,
  syncRoleMenuMessage,
} from 'utility/roleMenu';
import {
  defaultRoleMenuContent,
  MAX_MENU_TEXT,
  ROLE_MENU_SLOTS,
  ROLE_ROOM,
  roleMenuContentOf,
  roleMenuDefaultTexts,
  roleMenuTextLength,
} from 'utility/roleMenuContent';
import { missingBotPermissions } from 'utility/settings';
import { ThemeColors } from 'utility/theme';
import { mentionsToNames } from 'utility/welcome/mentions';

/** Posting a menu again: a few in a row, but not enough to flood a channel. */
const POST_LIMIT = { uses: 3, window: 30 * SECOND };
/** How long an answer waits for the menu's message. Discord only takes a few reactions a second, and the dashboard gives up after 10 seconds. */
const MESSAGE_WAIT = 5 * SECOND;
/** Long enough for any message link. */
const MAX_LINK_LENGTH = 200;

const invalid = () => new ApiError('invalid');
const asSettingsText = asText(DiscordLimits.messageTextLength);

/** Wait for a menu's message, but not longer than the answer can: it goes on either way. */
const settle = async (change: Promise<unknown>) => Promise.race([change, Bun.sleep(MESSAGE_WAIT)]);

const asMenuMessage = (style: RoleMenuStyle) =>
  asSlotContentInput({ slots: ROLE_MENU_SLOTS[style], defaultTexts: Object.values(HEAD_TEXT_ID), hasMember: false });

/** A text without what's around it, where one that's empty is none. */
const asOptionalText = (value: unknown) => orNull(asSettingsText)(value)?.trim() || null;

/** The settings as the page sends them, with everything in them checked except for whether they fit the server. */
export function asRoleMenuSettings(value: unknown, style: RoleMenuStyle): RoleMenuSettings {
  const sent = asFields(value);
  return {
    name: asOptionalText(sent.name),
    message: asMenuMessage(style)(sent.message),
    channelId: asSnowflake(sent.channelId),
    enabled: asBoolean(sent.enabled),
    singleChoice: asBoolean(sent.singleChoice),
    removeOnUnreact: asBoolean(sent.removeOnUnreact),
    requiredRoleIds: asUniqueList(asSnowflake, MAX_MENU_ROLES, (id) => id)(sent.requiredRoleIds),
    roles: asUniqueList(
      (entry) => {
        const { roleId, emoji } = asFields(entry);
        return { roleId: asSnowflake(roleId), emoji: asText(MAX_EMOJI_LENGTH)(emoji) };
      },
      MAX_MENU_ROLES,
      ({ roleId }) => roleId,
    )(sent.roles),
  };
}

/** The saved settings, with mentions as they're saved. */
const settingsOf = (menu: RoleMenu): RoleMenuSettings => ({
  name: menu.name,
  message: roleMenuContentOf(menu),
  channelId: menu.channelId,
  enabled: menu.enabled,
  singleChoice: menu.singleChoice,
  removeOnUnreact: menu.removeOnUnreact,
  requiredRoleIds: menu.requiredRoleIds,
  roles: menu.roles.map(({ roleId, emoji }) => ({ roleId, emoji })),
});

/** By what's in the settings, as posting the menu changes when it was updated too. */
const versionOf = (menu: RoleMenu) =>
  createHash('sha256')
    .update(JSON.stringify(settingsOf(menu)))
    .digest('hex');

/** Where members use a menu, or why they can't. */
function statusOf(guild: Guild, menu: RoleMenu): RoleMenuStatus {
  const { channelId, messageId, ownMessage } = menu;
  const url = messageId && messageLink(channelId, messageId, guild.id);
  const problem = ((): RoleMenuProblem | null => {
    if (!guild.channels.cache.has(channelId)) return 'channelGone';
    if (!ownMessage && !messageId) return 'messageGone';
    if (missingBotPermissions(guild, channelId, menuPermissions(menu)).length > 0) return 'permissions';
    if (menu.roles.length === 0) return 'noRoles';
    return messageId ? null : 'notPosted';
  })();
  return { problem, url };
}

export async function getRoleMenuList({ guild }: Access): Promise<RoleMenusAnswer> {
  const [menus, { roleMenusEnabled }] = await Promise.all([getRoleMenus(guild.id), getFeatureSwitches(guild.id)]);
  const t = guildTranslate(guild);
  return {
    settings: { enabled: roleMenusEnabled },
    menus: menus.map((menu) => ({
      id: menu.id,
      name: roleMenuName(menu, guild, t),
      style: menu.style,
      channelId: menu.channelId,
      roles: menu.roles.length,
      enabled: menu.enabled,
      ...statusOf(guild, menu),
    })),
    limits: { menus: MAX_ROLE_MENUS, name: MAX_NAME_LENGTH },
  };
}

export async function saveRoleMenusSwitch(access: Access, body: unknown): Promise<RoleMenusAnswer> {
  await settle(setRoleMenusEnabled(access.guild, asBoolean(asFields(body).enabled)));
  return getRoleMenuList(access);
}

const TARGET_ERRORS: Record<ReactionTargetProblem['problem'], ApiErrorCode> = {
  notFound: 'messageLink',
  permissions: 'reactions',
  taken: 'taken',
  noRoom: 'noRoom',
  full: 'noRoom',
};

/** The message a link leads to, refusing one that can't get a reaction menu, or not this one. */
async function reactionTarget(guild: Guild, link: unknown, menu?: RoleMenu) {
  const target = parseMessageLink(asText(MAX_LINK_LENGTH)(link));
  if (target?.guildId !== guild.id) throw new ApiError('messageLink');
  const problem = await reactionTargetProblem(guild, target.channelId, target.messageId, menu);
  if (problem) throw new ApiError(TARGET_ERRORS[problem.problem]);
  return { channelId: target.channelId, messageId: target.messageId };
}

/** Someone set up a menu on the message after it was checked. */
function refuseTaken(error: unknown): never {
  throw isMessageTaken(error) ? new ApiError('taken') : error;
}

/** Refuse a channel the bot can't post a menu in, or not react in if it needs to. The one it's in stays, as it may only be closed for a while. */
function checkMenuChannel(guild: Guild, channelId: string, current: string | null, style: RoleMenuStyle) {
  checkPostChannel(guild, channelId, current);
  if (channelId === current) return;
  if (missingBotPermissions(guild, channelId, menuPermissions({ style, ownMessage: true })).length > 0) throw new ApiError('reactions');
}

export async function createRoleMenuHere({ guild }: Access, body: unknown): Promise<RoleMenuCreateAnswer> {
  const input = asFields(body);
  const name = asText(MAX_NAME_LENGTH)(input.name).trim();
  if (!name) throw invalid();
  const target = asFields(input.target);
  const style = asOneOf<RoleMenuStyle>(['buttons', 'reactions'])(target.style);
  await ensureGuild(guild.id);
  if ((await countRoleMenus(guild.id)) >= MAX_ROLE_MENUS) throw new ApiError('limit');

  if ('link' in target) {
    if (style !== 'reactions') throw invalid();
    const { id } = await createRoleMenu(guild.id, name, await reactionTarget(guild, target.link)).catch(refuseTaken);
    return { id };
  }
  const channelId = asSnowflake(target.channelId);
  checkMenuChannel(guild, channelId, null, style);
  const { id } = await createRoleMenu(guild.id, name, { channelId, style });
  return { id };
}

/** The server's menu with that ID. */
async function load(guild: Guild, menuId: string): Promise<RoleMenu> {
  const menu = await getRoleMenu(menuId);
  if (menu?.guildId !== guild.id) throw new ApiError('gone');
  return menu;
}

export async function getRoleMenuPage({ guild }: Access, menuId: string): Promise<RoleMenuAnswer> {
  const [menu, { roleMenusEnabled }, customMessages] = await Promise.all([load(guild, menuId), getFeatureSwitches(guild.id), customMessagesOf(guild)]);
  const t = guildTranslate(guild);
  const settings = settingsOf(menu);
  const status = statusOf(guild, menu);
  const isIncomplete = status.problem === null && (await missingMenuReactions(guild, menu)).length > 0;

  return {
    id: menu.id,
    style: menu.style,
    ownMessage: menu.ownMessage,
    shownName: roleMenuName(menu, guild, t),
    settings: { ...settings, message: mapTexts(settings.message, mentionsToNames, guild) },
    version: versionOf(menu),
    status: isIncomplete ? { ...status, problem: 'missingReactions' } : status,
    isFeatureOn: roleMenusEnabled,
    customMessages,
    now: Date.now(),
    defaults: { content: defaultRoleMenuContent(menu.style), texts: roleMenuDefaultTexts(menu.style, t), color: ThemeColors.info },
    words: { disabled: t('roleMenu.message.disabled') },
    limits: { roles: MAX_MENU_ROLES, name: MAX_NAME_LENGTH, text: MAX_MENU_TEXT, role: ROLE_ROOM },
  };
}

/** The emoji of the roles as they're saved, refusing ones the bot can't use. One that was already there stays, even if it's gone. */
function withEmojis(guild: Guild, roles: RoleMenuSettings['roles'], current: RoleMenu['roles']) {
  return roles.map(({ roleId, emoji }) => {
    const parsed = parseEmoji(emoji, guild.emojis.cache.values());
    if (parsed) return { roleId, emoji: parsed };
    if (!current.some((role) => role.roleId === roleId && role.emoji === emoji)) throw new ApiError('emoji');
    return { roleId, emoji };
  });
}

export async function saveRoleMenuPage(access: Access, menuId: string, body: unknown): Promise<RoleMenuAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const menu = await load(guild, menuId);
  const { channelId, message, ...settings } = asRoleMenuSettings(input.settings, menu.style);
  if (versionOf(menu) !== version) throw new ApiError('outdated');

  const idsOf = (roles: { roleId: string }[]) => roles.map(({ roleId }) => roleId);
  checkRoles(access, idsOf(settings.roles), idsOf(menu.roles));
  const isUnknown = (id: string) => id === guild.id || !guild.roles.cache.has(id);
  if (settings.requiredRoleIds.some((id) => isUnknown(id) && !menu.requiredRoleIds.includes(id))) throw invalid();
  if (menu.ownMessage) checkMenuChannel(guild, channelId, menu.channelId, menu.style);
  else if (channelId !== menu.channelId) throw invalid();

  const roles = withEmojis(guild, settings.roles, menu.roles);
  const changes = {
    ...settings,
    roles,
    ...(menu.ownMessage && { message: await checkedSlotContent(access, message, roleMenuContentOf(menu), roleMenuTextLength(roles)) }),
  };
  if (changes.name !== null && changes.name.length > MAX_NAME_LENGTH) throw new ApiError('tooLong');
  if (!(await saveRoleMenu(menu.id, changes, (saved) => versionOf(saved) === version))) throw new ApiError('outdated');

  if (channelId !== menu.channelId) await moveRoleMenu(guild, menu.id, channelId);
  await settle(syncRoleMenuMessage(guild, menu.id));
  return getRoleMenuPage(access, menu.id);
}

export async function removeRoleMenu({ guild }: Access, menuId: string): Promise<null> {
  await deleteRoleMenu(guild, await load(guild, menuId));
  return null;
}

/** Post a menu again at the bottom of its channel, or try to add reactions that are missing on its message again. */
export async function postRoleMenuAgain(access: Access, menuId: string): Promise<RoleMenuAnswer> {
  const { guild, member } = access;
  const menu = await load(guild, menuId);
  if (takeBurst(`role-menu-post:${guild.id}:${member.id}`, POST_LIMIT) !== null) throw new ApiError('tooFast');
  const isIncomplete = (await missingMenuReactions(guild, menu)).length > 0;
  await settle(syncRoleMenuMessage(guild, menu.id, menu.ownMessage && !isIncomplete));
  return getRoleMenuPage(access, menu.id);
}

/** Move a menu on someone's message to another one. */
export async function moveRoleMenuTo(access: Access, menuId: string, body: unknown): Promise<RoleMenuAnswer> {
  const { guild } = access;
  const menu = await load(guild, menuId);
  if (menu.ownMessage) throw invalid();
  const { channelId, messageId } = await reactionTarget(guild, asFields(body).link, menu);
  // The same one again only adds what's missing on it
  if (messageId === menu.messageId) await settle(syncRoleMenuMessage(guild, menu.id));
  else await settle(moveReactionMenu(guild, menu.id, channelId, messageId)).catch(refuseTaken);
  return getRoleMenuPage(access, menu.id);
}
