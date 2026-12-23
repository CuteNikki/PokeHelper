import { randomUUID } from 'node:crypto';

import {
  ChannelType,
  type Client,
  escapeMarkdown,
  type Guild,
  type GuildMember,
  type Message,
  ThreadAutoArchiveDuration,
  type User,
  userMention,
} from 'discord.js';

import {
  countTalks,
  createTalk,
  deleteTalk,
  getGuildModmail,
  getOpenTalk,
  getTalk,
  isBlocked,
  markTalkClosed,
  type ModmailTalk,
  takeTalkNumber,
  updateTalk,
} from 'database/modmail';

import { fetchChannel, findMember, isDmRefused } from 'utility/discord';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { markThreadClosed, markThreadOpen } from 'utility/modmail/cache';
import { modmailChannel } from 'utility/modmail/access';
import { componentsOf } from 'utility/modmail/content';
import { limitOf, type ModmailLimit, tellStaff } from 'utility/modmail/limits';
import { findThread } from 'utility/modmail/relay';
import { buildGoodbye, buildGreeting, buildTalkCard, leaveRow, modmailNotice, senderLine } from 'utility/modmail/view';
import { postAs, prepareWebhook } from 'utility/modmail/webhook';
import { postTalkLog } from 'utility/modmail/logs';
import { KeyedQueue } from 'utility/queue';
import { quote } from 'utility/text';
import { ticketNumber } from 'utility/tickets/channel';

/** Conversations of the same member on a server start one at a time, so two quick messages can't start two. */
const queue = new KeyedQueue();

/** Why a conversation can't be started. */
export type StartProblem = 'unavailable' | 'blocked' | 'dmsClosed' | 'failed' | ModmailLimit;

/** The most characters of the member's name in a thread's name. */
const MAX_THREAD_USER_LENGTH = 80;

/**
 * Start a conversation, or find the one that's open already. The member gets a DM that says so, and the staff a message in their channel
 * with a thread on it. Without DMs from the bot there's nothing to answer in, so then it isn't started.
 * @param startedBy The staff member who writes first, if it isn't the member.
 */
export function startTalk(
  guild: Guild,
  user: User,
  startedBy: GuildMember | null = null,
): Promise<{ talk: ModmailTalk; isNew: boolean } | { problem: StartProblem }> {
  return queue.run(`${guild.id}:${user.id}`, async () => {
    const open = await getOpenTalk(guild.id, user.id);
    if (open && !(await closeIfGone(guild.client, open))) return { talk: open, isNew: false };

    const config = await getGuildModmail(guild.id);
    const channel = modmailChannel(guild, config);
    if (!config || !channel) return { problem: 'unavailable' };
    // The staff can still write to someone they blocked
    if (!startedBy && (await isBlocked(guild.id, user.id))) return { problem: 'blocked' };

    const t = guildTranslate(guild);
    const [member, earlier, number] = await Promise.all([findMember(guild, user.id), countTalks(guild.id, user.id), takeTalkNumber(guild.id)]);
    // Only for its members, also when they're asked by a message from before they left
    if (!member) return { problem: 'unavailable' };
    const startedById = startedBy?.id ?? null;
    // Nobody has to be called when the staff wrote first themselves
    const pings = startedBy ? [] : config.pingRoleIds.filter((id) => guild.roles.cache.has(id));
    const card = buildTalkCard(
      { number, userId: user.id, status: 'open', startedById, claimedById: startedById, closedById: null, closeReason: null },
      user,
      member,
      earlier,
      t,
      pings,
    );

    /** What went wrong. The staff hear of a limit, which only they can change, unless it's one of them who's told right away. */
    const problemOf = async (error: unknown): Promise<{ problem: StartProblem }> => {
      const limit = limitOf(error);
      if (limit && !startedBy) await tellStaff(channel, limit);
      if (limit) return { problem: limit };
      if (isDmRefused(error)) return { problem: 'dmsClosed' };
      logger.error(error, `Failed to start modmail #${number} in guild ${guild.id}`);
      return { problem: 'failed' };
    };

    // Made here, as the greeting's button needs it before the conversation is saved
    const id = randomUUID();
    let greeting: Message | null = null;
    let message: Message | null = null;
    try {
      await prepareWebhook(channel);
      // First, so nobody is pinged for someone who can't be answered. The staff's own message comes when they write first
      if (!startedBy) greeting = await user.send(buildGreeting(guild, { id }, config, t));
      message = await channel.send(card);
      const thread = await message.startThread({
        name: `${user.username.slice(0, MAX_THREAD_USER_LENGTH)}-${ticketNumber(number)}`,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        reason: `Modmail #${number}`,
      });
      const talk = await createTalk({
        id,
        guildId: guild.id,
        number,
        userId: user.id,
        channelId: channel.id,
        threadId: thread.id,
        startedById,
        claimedById: startedById,
      });
      markThreadOpen(thread.id);
      return { talk, isNew: true };
    } catch (error) {
      await greeting?.delete().catch((failure: unknown) => logger.warn(failure, `Failed to take back the greeting of modmail #${number}`));
      if (message) await discard(guild, message.id, channel.id, null);
      return problemOf(error);
    }
  });
}

/** Take back a conversation that couldn't be started: its record, its thread and the message it's on. */
async function discard(guild: Guild, messageId: string, channelId: string, talk: ModmailTalk | null) {
  if (talk) await deleteTalk(talk.id).catch((error: unknown) => logger.error(error, `Failed to delete the unstarted modmail ${talk.id}`));
  markThreadClosed(messageId);
  const channel = guild.channels.cache.get(channelId);
  if (channel?.type !== ChannelType.GuildText) return;
  // The thread has the message's ID, and may not have been made
  await guild.channels.delete(messageId).catch(() => null);
  await channel.messages
    .delete(messageId)
    .catch((error: unknown) => logger.warn(error, `Failed to delete the message of an unstarted modmail in ${channelId}`));
}

/** A member wrote with /modmail: start their conversation if there's none, and pass on what they wrote. */
export async function writeToStaff(guild: Guild, user: User, text: string): Promise<{ talk: ModmailTalk } | { problem: StartProblem }> {
  const started = await startTalk(guild, user);
  if ('problem' in started) return started;
  const t = guildTranslate(guild);
  try {
    const thread = await findThread(guild.client, started.talk);
    if (!thread) return { problem: 'failed' };
    await postAs(thread, user, { content: text });
    await updateTalk(started.talk.id, { lastActivityAt: new Date(), warnedAt: null });
  } catch (error) {
    logger.error(error, `Failed to pass a member's message on to modmail #${started.talk.number} of guild ${guild.id}`);
    return { problem: 'failed' };
  }
  // Their own words, so what the staff answer to is in the DMs too
  await user.send(modmailNotice(`${t('modmail.write.youWrote', { server: escapeMarkdown(guild.name) })}\n${quote(text)}`, 'info')).catch(() => null);
  return { talk: started.talk };
}

/** A staff member wrote to a member first, or again in a conversation that's open already. */
export async function writeToMember(staff: GuildMember, user: User, text: string): Promise<{ talk: ModmailTalk } | { problem: StartProblem }> {
  const { guild } = staff;
  const started = await startTalk(guild, user, staff);
  if ('problem' in started) return started;
  const { talk, isNew } = started;
  const t = guildTranslate(guild);
  const config = await getGuildModmail(guild.id);
  try {
    const message = componentsOf({ text, files: [] }, senderLine(guild, config?.showNames ? staff : null, t));
    // Someone who was written to doesn't know how this works yet
    const hint = isNew ? [...(modmailNotice(t('modmail.write.answerHere'), 'info').components ?? []), leaveRow(talk, t)] : [];
    await user.send({ ...message, components: [...message.components, ...hint], allowedMentions: { parse: [] } });
  } catch (error) {
    const dmsClosed = isDmRefused(error);
    if (!dmsClosed) logger.error(error, `Failed to write to ${user.id} from guild ${guild.id}`);
    if (isNew) await discard(guild, talk.threadId, talk.channelId, talk);
    return { problem: dmsClosed ? 'dmsClosed' : 'failed' };
  }
  const now = new Date();
  await updateTalk(talk.id, { lastActivityAt: now, warnedAt: null, ...(talk.firstResponseAt ? {} : { firstResponseAt: now }) });
  const thread = await findThread(guild.client, talk);
  await thread
    ?.send(modmailNotice(`${t('modmail.write.staffWrote', { user: userMention(staff.id) })}\n${quote(text)}`, 'success'))
    .catch((error: unknown) => logger.error(error, `Failed to note a message in modmail #${talk.number} of guild ${guild.id}`));
  return { talk };
}

/** Show how a conversation stands on its message in the staff's channel. */
export async function updateCard(guild: Guild, talk: ModmailTalk) {
  const channel = guild.channels.cache.get(talk.channelId);
  if (channel?.type !== ChannelType.GuildText) return;
  try {
    const [user, member, total] = await Promise.all([guild.client.users.fetch(talk.userId), findMember(guild, talk.userId), countTalks(guild.id, talk.userId)]);
    await channel.messages.edit(talk.threadId, buildTalkCard(talk, user, member, Math.max(0, total - 1), guildTranslate(guild)));
  } catch (error) {
    logger.warn(error, `Failed to update the message of modmail #${talk.number} in guild ${guild.id}`);
  }
}

/** Claim a conversation, or let go of it if it's theirs. Someone else's claim isn't taken over. What to say about it. */
export async function toggleTalkClaim(staff: GuildMember, talkId: string, t: Translate): Promise<{ notice: string; talk: ModmailTalk } | { error: string }> {
  const talk = await getTalk(talkId);
  if (!talk) return { error: t('modmail.actions.notFound') };
  if (talk.status === 'closed') return { error: t('modmail.actions.alreadyClosed') };
  if (talk.claimedById && talk.claimedById !== staff.id) return { error: t('modmail.actions.claimedByOther', { user: userMention(talk.claimedById) }) };
  const claimed = await updateTalk(talk.id, { claimedById: talk.claimedById ? null : staff.id });
  const gt = guildTranslate(staff.guild);
  return { talk: claimed, notice: gt(claimed.claimedById ? 'modmail.actions.claimed' : 'modmail.actions.unclaimed', { user: userMention(staff.id) }) };
}

/**
 * Close a conversation: both sides are told, its transcript goes to the log channel and its thread is locked.
 * @param by Who closed it, or null if nobody wrote for too long.
 * @param answer Runs before the thread is locked, as answers in it can't be changed after.
 * @returns Whether it was open.
 */
export async function closeTalk(client: Client, talkId: string, by: string | null, reason: string | null, answer?: () => Promise<unknown>): Promise<boolean> {
  const talk = await markTalkClosed(talkId, by, reason);
  if (!talk) return false;
  markThreadClosed(talk.threadId);
  const guild = client.guilds.cache.get(talk.guildId);
  // Everything after this only tells people, and each part goes on when another fails, as it's closed by now
  if (!guild) return true;

  const t = guildTranslate(guild);
  const failed = (error: unknown) => {
    logger.error(error, `Failed to read what's needed to close modmail #${talk.number} in guild ${guild.id}`);
    return null;
  };
  const [config, blocked, user] = await Promise.all([
    getGuildModmail(guild.id).catch(failed),
    isBlocked(guild.id, talk.userId).catch(failed),
    client.users.fetch(talk.userId).catch(() => null),
  ]);
  await user
    ?.send(buildGoodbye(guild, talk, { rating: config?.rating ?? false, isBlocked: blocked ?? false }, t))
    .catch((error: unknown) => logger.debug(error, `Couldn't tell ${talk.userId} that modmail #${talk.number} is closed`));

  const thread = await findThread(client, talk);
  const closedBy =
    by === talk.userId
      ? t('modmail.actions.closedByMember')
      : by
        ? t('modmail.actions.closedBy', { user: userMention(by) })
        : t('modmail.actions.closedInactive');
  const notice = [closedBy, reason ? quote(reason) : null].filter((line) => line !== null).join('\n');
  await thread?.send(modmailNotice(notice, 'warning')).catch((error: unknown) => logger.warn(error, `Failed to note that modmail #${talk.number} is closed`));
  await answer?.();
  await postTalkLog(guild, config, talk, thread, notice);
  await updateCard(guild, talk);
  try {
    await thread?.setLocked(true, `Modmail #${talk.number}`);
    await thread?.setArchived(true, `Modmail #${talk.number}`);
  } catch (error) {
    logger.warn(error, `Failed to lock the thread of modmail #${talk.number} in guild ${guild.id}`);
  }
  return true;
}

/**
 * Close a conversation whose thread was deleted without the bot hearing of it, like while it was offline, as nothing can be passed on
 * there anymore. Whether it was, which it isn't while Discord can't be asked.
 */
export async function closeIfGone(client: Client, talk: ModmailTalk): Promise<boolean> {
  if ((await fetchChannel(client, talk.threadId)) !== null) return false;
  await closeTalk(client, talk.id, client.user!.id, null);
  return true;
}
