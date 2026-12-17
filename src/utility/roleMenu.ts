import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type Guild,
  channelMention,
  type Message,
  type PermissionsString,
  roleMention,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import {
  deleteRoleMenu as deleteRoleMenuFromDatabase,
  getRoleMenu,
  getRoleMenuByMessageId,
  getRoleMenus,
  removeRoleFromMenus,
  replaceRoleMenuEmoji,
  updateRoleMenu,
  type RoleMenu,
} from 'database/roleMenu';

import { formatPermissions, isMessageGone } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { customEmojiId, isLockedEmoji } from 'utility/emoji';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { buildSlotMessage, hasButtonEmoji, withoutButtonEmoji } from 'utility/messages/slots';
import { KeyedQueue } from 'utility/queue';
import type { ResponsePayload } from 'utility/response';
import { fittingContent, ROLE_MENU_MESSAGE_ID, roleMenuContentOf, roleMenuDefaultTexts, roleMenuTextLength } from 'utility/roleMenuContent';
import { missingBotPermissions } from 'utility/settings';

/** The most role menus a server can have. */
export const MAX_ROLE_MENUS = 20;
/** The most roles in a menu, 4 rows of buttons. */
export const MAX_MENU_ROLES = 20;
/** What the bot needs in the channel a menu is posted in. */
export const ROLE_MENU_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];
/** What the bot needs in the channel of a reaction menu: to read the message, react to it, and take members' reactions back. */
export const REACTION_MENU_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'ReadMessageHistory', 'AddReactions', 'ManageMessages'];
/** What the bot needs to run a menu where it is. */
export const menuPermissions = ({ style, ownMessage }: Pick<RoleMenu, 'style' | 'ownMessage'>): PermissionsString[] => [
  ...new Set([...(ownMessage ? ROLE_MENU_CHANNEL_PERMISSIONS : []), ...(style === 'reactions' ? REACTION_MENU_PERMISSIONS : [])]),
];
/** Custom IDs of the buttons members pick their roles with, followed by the role ID. Kept from the first role menus, so their buttons keep working. */
export const ROLE_BUTTON_PREFIX = 'rr_sel_';

/** Changes to a menu's message run one after another per menu, so two quick changes can't post it twice. */
const queue = new KeyedQueue();

/**
 * Picks of the same member one at a time, by button or reaction, each with their roles as they are after the one before. Otherwise two
 * quick picks in a single-choice menu would each see none of the other's role, and both roles would be given.
 */
export const rolePicks = new KeyedQueue();

/** How an emoji is told apart in reactions: a server emoji by its ID, a normal one without the variation selector, which Discord may drop. */
export const emojiKey = (emoji: string) => customEmojiId(emoji) ?? emoji.replaceAll('\uFE0F', '');

/** The {@link emojiKey} of a reaction's emoji. */
export const reactionKey = (emoji: { id: string | null; name: string | null }) => emoji.id ?? emoji.name?.replaceAll('\uFE0F', '') ?? '';

/** What locked emojis are shown as in a menu: numbers, then letters, different for each, and none that the menu already uses. */
const STAND_INS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟', ...'🇦🇧🇨🇩🇪🇫🇬🇭🇮🇯🇰🇱🇲🇳🇴🇵'.match(/\p{RI}/gu)!];

/**
 * The menu with what its roles are picked with right now: a locked emoji, which nobody can react with or put on a button, as another one
 * of its own, until the server gets its boosts back. The settings keep it.
 */
export function withShownEmojis(menu: RoleMenu): RoleMenu {
  const locked = [...new Set(menu.roles.map((role) => role.emoji).filter(isLockedEmoji))];
  if (locked.length === 0) return menu;
  const used = new Set(menu.roles.map((role) => emojiKey(role.emoji)));
  const free = STAND_INS.filter((emoji) => !used.has(emojiKey(emoji)));
  const shown = new Map(locked.map((emoji, index) => [emoji, free[index] ?? emoji]));
  return { ...menu, roles: menu.roles.map((role) => ({ ...role, emoji: shown.get(role.emoji) ?? role.emoji })) };
}

/** Build the message members pick their roles from. It's public, so pass the server's language. */
export function buildRoleMenuMessage(saved: RoleMenu, t: Translate): ResponsePayload {
  const menu = withShownEmojis(saved);
  const content = fittingContent(roleMenuContentOf(menu), roleMenuTextLength(menu.roles));
  // The note is with what roles are picked with, which the list is for reactions
  const note = menu.enabled ? [] : [new TextDisplayBuilder().setContent(subtext(t('roleMenu.message.disabled')))];
  const list = menu.roles.length > 0 ? [new TextDisplayBuilder().setContent(roleLines(menu, t))] : [];
  return buildSlotMessage(`${ROLE_MENU_MESSAGE_ID}${menu.id}`, content, roleMenuDefaultTexts(menu.style, t), {
    roleList: menu.style === 'reactions' ? [...list, ...note] : list,
    roleButtons: [...note, ...roleButtons(menu)],
  });
}

/** Which emoji is which role. Mentions always show the role's current name, so the list never goes out of date. */
const roleLines = ({ roles }: RoleMenu, t: Translate) =>
  roles.map((role) => t('roleMenu.message.item', { emoji: role.emoji, role: roleMention(role.roleId) })).join('\n');

/** A button for each role, turned off while the menu is. */
function roleButtons({ roles, enabled }: RoleMenu) {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < roles.length; i += DiscordLimits.buttonsPerRow) {
    rows.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        roles
          .slice(i, i + DiscordLimits.buttonsPerRow)
          .map((role) =>
            new ButtonBuilder().setCustomId(`${ROLE_BUTTON_PREFIX}${role.roleId}`).setEmoji(role.emoji).setStyle(ButtonStyle.Secondary).setDisabled(!enabled),
          ),
      ),
    );
  }
  return rows;
}

/** The posted message of a menu, or null if it was deleted. Other problems, like Discord being down, are thrown, so a working menu isn't posted twice. */
async function fetchMenuMessage(guild: Guild, channelId: string, messageId: string): Promise<Message | null> {
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isTextBased()) return null;
  try {
    return await channel.messages.fetch(messageId);
  } catch (error) {
    if (isMessageGone(error)) return null;
    throw error;
  }
}

/**
 * Take a menu off its message: delete the bot's own post, or take the bot's reactions off a message that isn't the bot's to delete. A message that's already gone, or can't be changed, is left as it is.
 */
async function takeDownMenu(guild: Guild, menu: Pick<RoleMenu, 'ownMessage' | 'channelId' | 'messageId'>) {
  if (!menu.messageId) return;
  const message = await fetchMenuMessage(guild, menu.channelId, menu.messageId).catch(() => null);
  if (!message) return;

  if (menu.ownMessage) {
    await message.delete().catch((error: unknown) => logger.warn(error, `Failed to delete the role menu message ${message.id}`));
    return;
  }
  for (const reaction of message.reactions.cache.filter((reaction) => reaction.me).values()) {
    await reaction.users.remove().catch((error: unknown) => logger.warn(error, `Failed to take a reaction off the role menu message ${message.id}`));
  }
}

/**
 * Make a menu's posted message match its settings: edit, repost or take it down. Problems are logged rather than thrown, as the
 * settings are saved either way and the panel says when it isn't posted. `force` reposts it, moving it to the bottom of its channel.
 */
export async function syncRoleMenuMessage(guild: Guild, menuId: string, force = false) {
  return queue.run(menuId, () => syncNow(guild, menuId, force));
}

async function syncNow(guild: Guild, menuId: string, force: boolean) {
  try {
    const menu = await getRoleMenu(menuId);
    if (!menu || menu.guildId !== guild.id) return;
    if (!menu.ownMessage) return await syncOtherMessage(guild, menu);

    if (menu.roles.length === 0 || force) {
      await takeDownMenu(guild, menu);
      if (menu.messageId) await updateRoleMenu(menu.id, { messageId: null });
      if (menu.roles.length === 0) return;
    }

    // Role menus turned off for the server show as turned off, like a single menu that is
    const { roleMenusEnabled } = await getFeatureSwitches(guild.id);
    const payload = buildRoleMenuMessage({ ...menu, enabled: menu.enabled && roleMenusEnabled }, guildTranslate(guild));
    const message = menu.messageId && !force ? await fetchMenuMessage(guild, menu.channelId, menu.messageId) : null;
    if (message) {
      await message.edit(payload);
      if (menu.style === 'reactions') await syncReactions(message, menu);
      return;
    }

    const channel = guild.channels.cache.get(menu.channelId);
    if (!channel?.isTextBased()) return;
    const sent = await channel.send(payload);
    await updateRoleMenu(menu.id, { messageId: sent.id });
    if (menu.style === 'reactions') await syncReactions(sent, menu);
  } catch (error) {
    logger.error(error, `Failed to update the role menu ${menuId} in guild ${guild.id}`);
  }
}

/** Put a menu's reactions on a message that isn't the bot's. One that's gone is forgotten, so the panel says so. */
async function syncOtherMessage(guild: Guild, menu: RoleMenu) {
  if (!menu.messageId) return;
  const message = await fetchMenuMessage(guild, menu.channelId, menu.messageId);
  if (!message) {
    await updateRoleMenu(menu.id, { messageId: null });
    return;
  }
  await syncReactions(message, menu);
}

/**
 * Make the bot's reactions on a menu's message match its roles. The reactions of roles taken out go first, which makes room for new ones,
 * as a message can only have 20 different reactions.
 */
async function syncReactions(message: Message, saved: RoleMenu) {
  const menu = withShownEmojis(saved);
  const wanted = new Set(menu.roles.map((role) => emojiKey(role.emoji)));
  const own = message.reactions.cache.filter((reaction) => reaction.me);
  for (const reaction of own.filter((reaction) => !wanted.has(reactionKey(reaction.emoji))).values()) await reaction.users.remove();

  const present = new Set(own.map((reaction) => reactionKey(reaction.emoji)));
  for (const role of menu.roles) if (!present.has(emojiKey(role.emoji))) await message.react(role.emoji);
}

/** Why a message can't get a reaction menu. */
export type ReactionTargetProblem =
  | { problem: 'notFound' }
  | { problem: 'taken' }
  | { problem: 'permissions'; channelId: string; missing: PermissionsString[] }
  /** It already has as many different reactions as it can. */
  | { problem: 'noRoom' }
  /** It has room for fewer reactions than the menu needs. */
  | { problem: 'full'; needed: number; room: number };

/**
 * Why a message can't get a reaction menu, or null if it can. `menu` is the one that's moved there, if one is.
 * Problems asking Discord are thrown, so a message isn't called deleted when it's not.
 */
export async function reactionTargetProblem(guild: Guild, channelId: string, messageId: string, menu?: RoleMenu): Promise<ReactionTargetProblem | null> {
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isTextBased()) return { problem: 'notFound' };

  const missing = missingBotPermissions(guild, channelId, REACTION_MENU_PERMISSIONS);
  if (missing.length > 0) return { problem: 'permissions', channelId, missing };

  const message = await fetchMenuMessage(guild, channelId, messageId);
  if (!message) return { problem: 'notFound' };
  const existing = await getRoleMenuByMessageId(messageId);
  if (existing && existing.id !== menu?.id) return { problem: 'taken' };

  // Room for the menu's emoji that aren't on it yet, or for a first one when it's new, as a message takes 20 different ones
  const present = new Set(message.reactions.cache.map((reaction) => reactionKey(reaction.emoji)));
  const needed = menu
    ? new Set(
        withShownEmojis(menu)
          .roles.map((role) => emojiKey(role.emoji))
          .filter((key) => !present.has(key)),
      ).size
    : 1;
  const room = DiscordLimits.reactionsPerMessage - present.size;
  if (room <= 0) return { problem: 'noRoom' };
  return needed > room ? { problem: 'full', needed, room } : null;
}

/** Why a message can't get a reaction menu, in words. */
export function describeTargetProblem(target: ReactionTargetProblem, t: Translate): string {
  switch (target.problem) {
    case 'permissions':
      return t('roleMenu.target.permissions', { channel: channelMention(target.channelId), permissions: formatPermissions(target.missing, t) });
    case 'full':
      return t('roleMenu.target.full', { count: target.needed, room: target.room, max: DiscordLimits.reactionsPerMessage });
    case 'noRoom':
      return t('roleMenu.target.noRoom', { max: DiscordLimits.reactionsPerMessage });
    default:
      return t(`roleMenu.target.${target.problem}`);
  }
}

/**
 * The emoji of a reaction menu's roles that the bot couldn't react with, like when the message already had 20 different reactions.
 * None when its message is gone, which the panel says another way.
 */
export async function missingMenuReactions(guild: Guild, menu: RoleMenu): Promise<string[]> {
  if (menu.style !== 'reactions' || !menu.messageId) return [];
  const message = await fetchMenuMessage(guild, menu.channelId, menu.messageId).catch(() => null);
  if (!message) return [];
  const own = new Set(message.reactions.cache.filter((reaction) => reaction.me).map((reaction) => reactionKey(reaction.emoji)));
  return [...new Set(withShownEmojis(menu).roles.map((role) => role.emoji))].filter((emoji) => !own.has(emojiKey(emoji)));
}

/** Turn all menus of a server on or off at once. The posted ones show their buttons turned off, or on again. */
export async function setRoleMenusEnabled(guild: Guild, isEnabled: boolean) {
  await setFeatureSwitch(guild.id, 'roleMenusEnabled', isEnabled);
  for (const menu of await getRoleMenus(guild.id)) await syncRoleMenuMessage(guild, menu.id);
}

/** Move a menu to another channel: its message there is posted by {@link syncRoleMenuMessage}, and the old one is deleted. */
export async function moveRoleMenu(guild: Guild, menuId: string, channelId: string) {
  return queue.run(menuId, async () => {
    const menu = await getRoleMenu(menuId);
    if (!menu || menu.guildId !== guild.id || !menu.ownMessage || menu.channelId === channelId) return;
    await takeDownMenu(guild, menu);
    await updateRoleMenu(menuId, { channelId, messageId: null });
  });
}

/**
 * Move a menu on someone's message to another one, checked with {@link reactionTargetProblem}: the bot's reactions go from the old one to it. The
 * new message is taken first, so a menu set up on it meanwhile, which throws (see `isMessageTaken`), leaves this one where it was.
 */
export async function moveReactionMenu(guild: Guild, menuId: string, channelId: string, messageId: string) {
  return queue.run(menuId, async () => {
    const menu = await getRoleMenu(menuId);
    if (!menu || menu.guildId !== guild.id || menu.ownMessage || menu.messageId === messageId) return;
    await updateRoleMenu(menuId, { channelId, messageId });
    await takeDownMenu(guild, menu);
    await syncNow(guild, menuId, false);
  });
}

export async function deleteRoleMenu(guild: Guild, menu: RoleMenu) {
  return queue.run(menu.id, async () => {
    await takeDownMenu(guild, menu);
    await deleteRoleMenuFromDatabase(menu.id);
  });
}

/** What roles get instead of an emoji that's deleted, until it's changed. */
const REPLACED_EMOJI = '🏷️';

/**
 * Give the roles with a deleted emoji another one, take it off the other buttons on the menus, and update their messages, which Discord
 * wouldn't take with it anymore.
 */
export async function handleDeletedEmoji(guild: Guild, emojiId: string) {
  const isDeleted = (emoji: string) => customEmojiId(emoji) === emojiId;
  const menuIds = new Set(await replaceRoleMenuEmoji(guild.id, isDeleted, REPLACED_EMOJI));
  for (const menu of await getRoleMenus(guild.id)) {
    const content = roleMenuContentOf(menu);
    if (!hasButtonEmoji(content, isDeleted)) continue;
    await updateRoleMenu(menu.id, { message: withoutButtonEmoji(content, isDeleted) });
    menuIds.add(menu.id);
  }
  for (const menuId of menuIds) await syncRoleMenuMessage(guild, menuId);
}

/** Update the messages and reactions of the menus that use an emoji that got locked or unlocked, which they show another way while it's locked. */
export async function handleEmojiLockChange(guild: Guild, emojiId: string) {
  const usesIt = (emoji: string) => customEmojiId(emoji) === emojiId;
  for (const menu of await getRoleMenus(guild.id)) {
    if (menu.roles.some((role) => usesIt(role.emoji)) || hasButtonEmoji(roleMenuContentOf(menu), usesIt)) {
      await syncRoleMenuMessage(guild, menu.id);
    }
  }
}

/** Take a deleted role out of a guild's menus, and update their messages so its button is gone. */
export async function handleDeletedRole(guild: Guild, roleId: string) {
  const menuIds = await removeRoleFromMenus(guild.id, roleId);
  for (const menuId of menuIds) await syncRoleMenuMessage(guild, menuId);
}
