import {
  bold,
  type Client,
  escapeMarkdown,
  type Guild,
  type GuildMember,
  hyperlink,
  messageLink,
  type MessageReaction,
  type PartialMessageReaction,
  type PartialUser,
  type User,
} from 'discord.js';

import { getFeatureSwitches } from 'database/features';
import { getRoleMenuByMessageId, mayHaveReactionMenu, type RoleMenu } from 'database/roleMenu';

import { isBlacklistedUser } from 'utility/blacklist';
import { fetchMember } from 'utility/discord';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { takeCooldown } from 'utility/rateLimit';
import { createResponse } from 'utility/response';
import { emojiKey, reactionKey, rolePicks, syncRoleMenuMessage, withShownEmojis } from 'utility/roleMenu';
import { canGiveRole } from 'utility/roles';

/** How long a member waits for another DM about reactions that didn't work, so reacting again and again doesn't DM them each time. */
const FAILURE_DM_COOLDOWN_SECONDS = 60;
const FAILURE_DM_COOLDOWN_KEY = 'roleMenu:reactionFailed';
/** How long a reaction the bot took back is remembered, which is plenty for Discord to send the removal. */
const TAKEN_BACK_MS = 60_000;

/**
 * Reactions the bot took back itself, by message, member and emoji. Their removal mustn't take the role, as nothing was given, or in a
 * single-choice menu, the old role was already swapped for the new one.
 */
const takenBack = new Set<string>();
const takenBackKey = (messageId: string, userId: string, key: string) => `${messageId}:${userId}:${key}`;

type Reaction = MessageReaction | PartialMessageReaction;

/** Take a member's reaction off a message, remembered so its removal doesn't change their roles. */
async function takeBack(reaction: Reaction, userId: string) {
  const id = takenBackKey(reaction.message.id, userId, reactionKey(reaction.emoji));
  takenBack.add(id);
  setTimeout(() => takenBack.delete(id), TAKEN_BACK_MS);
  await reaction.users.remove(userId).catch((error: unknown) => {
    takenBack.delete(id);
    logger.warn(error, `Failed to take back a reaction on the role menu message ${reaction.message.id}`);
  });
}

/** Take back a member's reaction of another role of the menu, after a single-choice menu swapped that role for a new one. */
async function takeBackOther(reaction: Reaction, userId: string, emoji: string) {
  const message = reaction.message.partial ? await reaction.message.fetch().catch(() => null) : reaction.message;
  const other = message?.reactions.cache.find((candidate) => reactionKey(candidate.emoji) === emojiKey(emoji));
  if (other) await takeBack(other, userId);
}

/** Tell a member why their reaction didn't work, unless they were told a moment ago. Closed DMs are fine, the reaction is gone either way. */
async function sendFailure(user: User, guild: Guild, message: Reaction['message'], roleIds: string[], added: boolean, reason: string, t: Translate) {
  if (takeCooldown(FAILURE_DM_COOLDOWN_KEY, user.id, FAILURE_DM_COOLDOWN_SECONDS) !== null) return;
  // Role mentions don't show in DMs, so the roles go by their names
  const role = roleIds.map((roleId) => bold(escapeMarkdown(guild.roles.cache.get(roleId)?.name ?? t('roleMenu.reaction.unknownRole')))).join(', ');
  const jump = hyperlink(t('roleMenu.reaction.jump'), messageLink(message.channelId, message.id, guild.id));
  const content = t(added ? 'roleMenu.reaction.notGiven' : 'roleMenu.reaction.notRemoved', { role, server: bold(escapeMarkdown(guild.name)), reason, jump });
  await user.send(createResponse(content, 'error')).catch(() => null);
}

/**
 * Put the bot's reactions back on the message of a reaction menu, after they were taken off, like by a moderator clearing its reactions.
 * Members keep the roles they picked.
 */
export async function restoreMenuReactions(client: Client, guildId: string | null, messageId: string) {
  const guild = guildId ? client.guilds.cache.get(guildId) : undefined;
  if (!guild || !(await mayHaveReactionMenu(guild.id, messageId))) return;
  const menu = await getRoleMenuByMessageId(messageId);
  if (menu?.guildId === guild.id && menu.style === 'reactions') await syncRoleMenuMessage(guild, menu.id);
}

/**
 * Someone reacted to a message, or took a reaction back: if it's the emoji of a role in a reaction menu, give or take that role. What
 * doesn't work is taken back, with a DM saying why, as a reaction has no reply only they can see.
 */
export async function handleMenuReaction(client: Client, reaction: Reaction, user: User | PartialUser, added: boolean) {
  const guild = reaction.message.guildId ? client.guilds.cache.get(reaction.message.guildId) : undefined;
  if (!guild) return;
  // The bot's own reaction taken off goes back on, while one it takes off itself, of a role taken out of the menu, stays off
  if (user.id === client.user?.id) return added ? undefined : restoreMenuReactions(client, guild.id, reaction.message.id);

  const key = reactionKey(reaction.emoji);
  // Taken back by the bot, which only happens after it already handled the reaction
  if (!added && takenBack.delete(takenBackKey(reaction.message.id, user.id, key))) return;

  // A member's reactions one at a time, in the order they came, from the first lookup on. Otherwise a quick unreact could be done before
  // the reaction it takes back, and leave the role given
  return rolePicks.run(`${guild.id}:${user.id}`, () => applyReaction(guild, reaction, user, key, added));
}

/**
 * In a single-choice menu, take away the member's other roles of the menu and their reactions, once the new ones are given, also when they
 * already had those. The new pick is complete by then, so a failure here only leaves an old role too, rather than undoing the new one.
 */
async function dropOtherPicks(reaction: Reaction, member: GuildMember, menu: RoleMenu, key: string) {
  try {
    const others = menu.roles.filter((role) => emojiKey(role.emoji) !== key && member.roles.cache.has(role.roleId));
    for (const other of others) await member.roles.remove(other.roleId);
    for (const emoji of new Set(others.map((other) => other.emoji))) await takeBackOther(reaction, member.id, emoji);
  } catch (error) {
    logger.error(error, `Failed to take the other roles of the single-choice role menu ${menu.id} from ${member.id}`);
  }
}

/** Give or take the roles of a reaction, for {@link handleMenuReaction}, while no other pick of the member runs. */
async function applyReaction(guild: Guild, reaction: Reaction, user: User | PartialUser, key: string, added: boolean) {
  if (!(await mayHaveReactionMenu(guild.id, reaction.message.id))) return;
  const saved = await getRoleMenuByMessageId(reaction.message.id);
  if (saved?.guildId !== guild.id || saved.style !== 'reactions') return;
  const menu = withShownEmojis(saved);
  // Usually one role, but a menu can give several for the same emoji
  const roleIds = menu.roles.filter((role) => emojiKey(role.emoji) === key).map((role) => role.roleId);
  if (roleIds.length === 0) return;
  if (!added && !menu.removeOnUnreact) return;

  const reactor = user.partial ? await user.fetch().catch(() => null) : user;
  if (!reactor || reactor.bot) return;
  // Taking a role off still works, only picking one doesn't
  if (added && isBlacklistedUser(reactor.id)) return takeBack(reaction, reactor.id);

  // In the server's language, as the bot doesn't know the member's own from a reaction
  const t = guildTranslate(guild);
  const fail = async (reason: string) => {
    if (added) await takeBack(reaction, reactor.id);
    await sendFailure(reactor, guild, reaction.message, roleIds, added, reason, t);
  };

  if (!menu.enabled || !(await getFeatureSwitches(guild.id)).roleMenusEnabled) return fail(t('roleMenu.reaction.disabled'));
  // The roles or the bot's own roles may have changed since the menu was set up
  if (!roleIds.every((roleId) => canGiveRole(guild, roleId))) return fail(t('roleMenu.reaction.cantAssign'));

  // The roles given this time, taken back again if giving the rest fails, as the reaction is taken back then too
  const given: string[] = [];
  try {
    // As they are now, which the pick before may have changed
    const member = await fetchMember(guild, reactor.id);
    if (member === null) return;
    if (!member) throw new Error(`Couldn't fetch ${reactor.id} to update their roles`);

    if (!added) {
      // Taking roles back always works, also for those who lost the role they needed to pick them
      for (const roleId of roleIds.filter((id) => member.roles.cache.has(id))) await member.roles.remove(roleId);
      return;
    }

    if (menu.requiredRoleIds.length > 0 && !member.roles.cache.some((role) => menu.requiredRoleIds.includes(role.id))) {
      const names = menu.requiredRoleIds.map((id) => guild.roles.cache.get(id)?.name).filter((name) => name !== undefined);
      return await fail(t('roleMenu.reaction.requirements', { roles: names.map((name) => bold(escapeMarkdown(name))).join(', ') }));
    }

    // The new ones first, and the old ones only once they're given, so a failure doesn't leave them with neither
    for (const roleId of roleIds.filter((id) => !member.roles.cache.has(id))) {
      await member.roles.add(roleId);
      given.push(roleId);
    }
    if (menu.singleChoice) await dropOtherPicks(reaction, member, menu, key);
  } catch (error) {
    logger.error(error, `Failed to update the reaction roles ${roleIds.join(', ')} for ${reactor.id} in guild ${guild.id}`);
    const member = given.length > 0 ? await fetchMember(guild, reactor.id) : null;
    for (const roleId of given) {
      await member?.roles
        .remove(roleId)
        .catch((undoError: unknown) => logger.warn(undoError, `Failed to take back the reaction role ${roleId} from ${reactor.id}`));
    }
    await fail(t('roleMenu.reaction.error'));
  }
}
