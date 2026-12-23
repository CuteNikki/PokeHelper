import {
  type Client,
  type Guild,
  type Message,
  type MessageReaction,
  type PartialMessage,
  type PartialMessageReaction,
  type PartialUser,
  type PermissionsString,
  type User,
} from 'discord.js';

import {
  enterGiveaway,
  getGiveaway,
  getGiveawayByMessage,
  type Giveaway,
  leaveGiveaway,
  mayHaveReactionGiveaway,
  setAllEntries,
  setGiveawayMessage,
} from 'database/giveaways';

import { isBlacklistedUser } from 'utility/blacklist';
import { fetchMember, isMessageGone } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { fetchMembers } from 'utility/giveaways/members';
import { isRunning } from 'utility/giveaways/entry';
import { bonusRolesOf, countEntries } from 'utility/giveaways/rules';
import { giveawayChannel } from 'utility/giveaways/sync';
import { logger } from 'utility/logger';
import { KeyedQueue } from 'utility/queue';
import { emojiKey, reactionKey } from 'utility/roleMenu';

/**
 * A reaction giveaway is on a message that's already there, someone else's, and whoever reacts to it with its emoji enters. The bot never
 * edits or deletes that message: it only adds its own reaction, for people to click, and replies to it with the winners.
 */

/** What the bot needs in the channel of the message: to see it, react to it, and reply to it with the winners. */
export const REACTION_GIVEAWAY_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'ReadMessageHistory', 'AddReactions', 'SendMessages'];

/** What a new reaction giveaway enters with, unless the message has a reaction already, which people likely mean. */
export const DEFAULT_REACTION_EMOJI = '🎉';

export const isReactionGiveaway = (giveaway: Pick<Giveaway, 'reactionEmoji'>): giveaway is Pick<Giveaway, 'reactionEmoji'> & { reactionEmoji: string } =>
  giveaway.reactionEmoji !== null;

/**
 * The emoji a new reaction giveaway on a message enters with: the reaction most people used there, or else the default. Only one the bot
 * can react with too: a normal one, or one of a server it's on that isn't locked.
 */
export function suggestedEmoji(message: Message | PartialMessage): string {
  const usable = (id: string | null) => id === null || message.client.emojis.cache.get(id)?.available === true;
  const reactions = [...message.reactions.cache.values()].filter((reaction) => usable(reaction.emoji.id));
  const top = reactions.toSorted((a, b) => (b.count ?? 0) - (a.count ?? 0))[0];
  return top ? top.emoji.toString() : DEFAULT_REACTION_EMOJI;
}

/** The message of a reaction giveaway, null if it's gone, or undefined if Discord couldn't be asked. */
export async function fetchGiveawayMessage(guild: Guild, channelId: string, messageId: string): Promise<Message | null | undefined> {
  const channel = await giveawayChannel(guild, channelId);
  if (!channel) return channel;
  try {
    return await channel.messages.fetch(messageId);
  } catch (error) {
    if (isMessageGone(error)) return null;
    logger.warn(error, `Failed to fetch the message ${messageId} of a reaction giveaway in guild ${guild.id}`);
    return undefined;
  }
}

/** Put the bot's reaction on the message, for people to click. Whether it worked. */
export async function addOwnReaction(message: Message, emoji: string) {
  try {
    await message.react(emoji);
    return true;
  } catch (error) {
    logger.debug(error, `Failed to react to the message ${message.id} of a reaction giveaway`);
    return false;
  }
}

/** Take the bot's reaction off the message again, once the giveaway is over or deleted. The reactions of everyone else stay. */
export async function removeOwnReaction(guild: Guild, giveaway: Giveaway) {
  if (!isReactionGiveaway(giveaway) || !giveaway.messageId) return;
  const message = await fetchGiveawayMessage(guild, giveaway.channelId, giveaway.messageId);
  const reaction = message?.reactions.cache.find((candidate) => reactionKey(candidate.emoji) === emojiKey(giveaway.reactionEmoji));
  await reaction?.users.remove(guild.client.user.id).catch((error: unknown) => logger.debug(error, `Failed to take back the reaction on ${message?.id}`));
}

/**
 * Take a giveaway's post down, when it's deleted: its own post is deleted, while on someone else's message only the bot's reaction comes
 * off, as the message isn't the bot's to delete.
 */
export async function takeDownPost(guild: Guild, giveaway: Giveaway) {
  if (isReactionGiveaway(giveaway)) return removeOwnReaction(guild, giveaway);
  const channel = guild.channels.cache.get(giveaway.channelId);
  if (!giveaway.messageId || !channel?.isTextBased()) return;
  await channel.messages.delete(giveaway.messageId).catch((error: unknown) => logger.debug(error, `Couldn't delete the post of giveaway ${giveaway.id}`));
}

/**
 * Take someone's reaction off a reaction giveaway's message, when staff take them out of it. Needs Manage Messages, as it's their reaction.
 * Whether they're out: true for a giveaway with its own post, and when the message or their reaction is gone already.
 */
export async function removeReactionOf(guild: Guild, giveaway: Pick<Giveaway, 'id' | 'channelId' | 'messageId' | 'reactionEmoji'>, userId: string) {
  if (!isReactionGiveaway(giveaway) || !giveaway.messageId) return true;
  const message = await fetchGiveawayMessage(guild, giveaway.channelId, giveaway.messageId);
  if (message === null) return true;
  const reaction = message?.reactions.cache.find((candidate) => reactionKey(candidate.emoji) === emojiKey(giveaway.reactionEmoji));
  if (!message || !reaction) return Boolean(message);
  try {
    await reaction.users.remove(userId);
    return true;
  } catch (error) {
    logger.debug(error, `Failed to take ${userId}'s reaction off the message of giveaway ${giveaway.id}`);
    return false;
  }
}

/** Everyone who reacted with the giveaway's emoji, a page at a time as Discord sends them, without bots and those on the blacklist. */
async function fetchReactors(reaction: MessageReaction): Promise<string[]> {
  const userIds: string[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await reaction.users.fetch({ limit: DiscordLimits.reactionUsersPerRequest, ...(after && { after }) });
    for (const user of page.values()) if (!user.bot && !isBlacklistedUser(user.id)) userIds.push(user.id);
    if (page.size < DiscordLimits.reactionUsersPerRequest) return userIds;
    after = page.lastKey();
  }
}

/** Reads of a giveaway's reactions one at a time, so an older one never overwrites a newer one. */
const reads = new KeyedQueue();

/**
 * Make a running reaction giveaway's entries the reactions on its message as they are now, with everyone's bonus entries: when it starts,
 * as people may have reacted already, and right before the draw, in case reactions came or went while the bot was offline. When the message
 * is gone, or Discord can't be asked, the entries it has stay, as they're the best there is.
 */
export const readReactionEntries = (guild: Guild, giveawayId: string) =>
  reads.run(giveawayId, async () => {
    const giveaway = await getGiveaway(guild.id, giveawayId);
    if (giveaway?.status !== 'active' || !isReactionGiveaway(giveaway) || !giveaway.messageId) return;
    const message = await fetchGiveawayMessage(guild, giveaway.channelId, giveaway.messageId);
    if (message === null) {
      await setGiveawayMessage(giveaway.id, null);
      return;
    }
    if (!message) return;
    const reaction = message.reactions.cache.find((candidate) => reactionKey(candidate.emoji) === emojiKey(giveaway.reactionEmoji));
    try {
      const userIds = reaction ? await fetchReactors(reaction) : [];
      // Members who left can't win, so they're left out, like when someone leaves while it runs
      const members = await fetchMembers(guild, userIds);
      const bonusRoles = bonusRolesOf(giveaway);
      await setAllEntries(
        giveaway.id,
        [...members.values()].map((member) => ({ userId: member.id, entries: countEntries([...member.roles.cache.keys()], bonusRoles) })),
      );
    } catch (error) {
      logger.warn(error, `Failed to read the reactions of giveaway ${giveaway.id} in guild ${guild.id}`);
    }
  });

/** Reads every reaction again in the background, like after a moderator cleared them. */
export function readReactionEntriesSoon(guild: Guild, giveawayId: string) {
  void readReactionEntries(guild, giveawayId).catch((error: unknown) => logger.error(error, `Failed to read the reactions of giveaway ${giveawayId}`));
}

type Reaction = MessageReaction | PartialMessageReaction;

/** Reactions of the same member to the same giveaway one at a time, in the order they came, so a quick unreact can't overtake the reaction. */
const picks = new KeyedQueue();

/** The running reaction giveaway on a message, if there's one. */
async function runningGiveawayOn(guild: Guild, messageId: string) {
  if (!(await mayHaveReactionGiveaway(guild.id, messageId))) return null;
  const giveaway = await getGiveawayByMessage(messageId);
  return giveaway?.guildId === guild.id && isReactionGiveaway(giveaway) && isRunning(giveaway) ? giveaway : null;
}

/** Someone reacted to a message or took a reaction back: with the emoji of a running reaction giveaway on it, they enter or leave it. */
export async function handleGiveawayReaction(client: Client, reaction: Reaction, user: User | PartialUser, added: boolean) {
  const guild = reaction.message.guildId ? client.guilds.cache.get(reaction.message.guildId) : undefined;
  if (!guild) return;
  const giveaway = await runningGiveawayOn(guild, reaction.message.id);
  if (!giveaway || reactionKey(reaction.emoji) !== emojiKey(giveaway.reactionEmoji)) return;

  // The bot's own reaction, taken off by someone, goes back on, so people can still click it
  if (user.id === client.user?.id) {
    if (!added) {
      const message = reaction.message.partial ? await reaction.message.fetch().catch(() => null) : reaction.message;
      if (message) await addOwnReaction(message, giveaway.reactionEmoji);
    }
    return;
  }

  await picks.run(`${giveaway.id}:${user.id}`, async () => {
    if (!added) return void (await leaveGiveaway(giveaway.id, user.id));
    const reactor = user.partial ? await user.fetch().catch(() => null) : user;
    if (!reactor || reactor.bot || isBlacklistedUser(reactor.id)) return;
    const member = guild.members.cache.get(reactor.id) ?? (await fetchMember(guild, reactor.id));
    if (!member) return;
    // Whether they meet the rules is looked at when it's drawn, as a reaction has no reply that could say what's missing
    await enterGiveaway(giveaway.id, member.id, countEntries([...member.roles.cache.keys()], bonusRolesOf(giveaway)));
  });
}

/** All reactions, or all of one emoji, were taken off a message, like by a moderator: the entries go with them, and the bot's comes back. */
export async function handleGiveawayReactionsCleared(client: Client, guildId: string | null, messageId: string) {
  const guild = guildId ? client.guilds.cache.get(guildId) : undefined;
  if (!guild) return;
  const giveaway = await runningGiveawayOn(guild, messageId);
  if (!giveaway) return;
  const message = await fetchGiveawayMessage(guild, giveaway.channelId, messageId);
  if (message) await addOwnReaction(message, giveaway.reactionEmoji);
  readReactionEntriesSoon(guild, giveaway.id);
}
