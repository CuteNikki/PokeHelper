import {
  ChannelType,
  type Client,
  escapeMarkdown,
  type Guild,
  type GuildMember,
  RESTJSONErrorCodes,
  type TextChannel,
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

import { findMember, isDiscordError } from 'utility/discord';
import { HOUR, SECOND } from 'utility/duration';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { markThreadClosed, markThreadOpen } from 'utility/modmail/cache';
import { modmailChannel } from 'utility/modmail/access';
import { componentsOf } from 'utility/modmail/content';
import { findThread } from 'utility/modmail/relay';
import { buildGoodbye, buildGreeting, buildTalkCard, leaveRow, modmailNotice, senderLine } from 'utility/modmail/view';
import { postAs } from 'utility/modmail/webhook';
import { postTalkLog } from 'utility/modmail/logs';
import { KeyedQueue } from 'utility/queue';
import { takeCooldown } from 'utility/rateLimit';
import { quote } from 'utility/text';
import { ticketNumber } from 'utility/tickets/channel';

/** Conversations of the same member on a server start one at a time, so two quick messages can't start two. */
const queue = new KeyedQueue();

/** Why a conversation can't be started. */
export type StartProblem = 'unavailable' | 'blocked' | 'dmsClosed' | 'full' | 'failed';

/** The most characters of the member's name in a thread's name. */
const MAX_THREAD_USER_LENGTH = 80;
/** How many seconds the staff aren't told again that the server is out of threads. */
const FULL_NOTICE_COOLDOWN = HOUR / SECOND;

/**
 * Start a conversation, or find the one that's open already. The staff get a message in their channel with a thread on it, and the member
 * a DM that says so. Without DMs from the bot there's nothing to answer in, so then it isn't started after all.
 * @param startedBy The staff member who writes first, if it isn't the member.
 */
export function startTalk(
  guild: Guild,
  user: User,
  startedBy: GuildMember | null = null,
): Promise<{ talk: ModmailTalk; isNew: boolean } | { problem: StartProblem }> {
  return queue.run(`${guild.id}:${user.id}`, async () => {
    const open = await getOpenTalk(guild.id, user.id);
    if (open) return { talk: open, isNew: false };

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

    const message = await channel.send(card).catch((error: unknown) => {
      logger.error(error, `Failed to start modmail #${number} in guild ${guild.id}`);
      return null;
    });
    if (!message) return { problem: 'failed' };

    let talk: ModmailTalk | null = null;
    try {
      const thread = await message.startThread({
        name: `${user.username.slice(0, MAX_THREAD_USER_LENGTH)}-${ticketNumber(number)}`,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        reason: `Modmail #${number}`,
      });
      talk = await createTalk({
        guildId: guild.id,
        number,
        userId: user.id,
        channelId: channel.id,
        threadId: thread.id,
        startedById,
        claimedById: startedById,
      });
      // The staff's own message comes with it when they write first, so the greeting is only for members who did
      if (!startedBy) await user.send(buildGreeting(guild, talk, config, t));
      markThreadOpen(thread.id);
      return { talk, isNew: true };
    } catch (error) {
      const dmsClosed = isDiscordError(error, RESTJSONErrorCodes.CannotSendMessagesToThisUser);
      const isFull = isDiscordError(error, RESTJSONErrorCodes.MaximumActiveThreads);
      if (!dmsClosed && !isFull) logger.error(error, `Failed to start modmail #${number} in guild ${guild.id}`);
      await discard(guild, message.id, channel.id, talk);
      // Someone of the staff who writes first is told right away themselves
      if (isFull && !startedBy) await tellStaffFull(channel, t);
      return { problem: dmsClosed ? 'dmsClosed' : isFull ? 'full' : 'failed' };
    }
  });
}

/** Tell the staff that someone couldn't write to them, as the server has as many active threads as Discord allows, which only they can change. */
async function tellStaffFull(channel: TextChannel, t: Translate) {
  if (takeCooldown('modmail-full', channel.guild.id, FULL_NOTICE_COOLDOWN) !== null) return;
  await channel
    .send(modmailNotice(t('modmail.threadsFull'), 'warning'))
    .catch((error: unknown) => logger.warn(error, `Failed to say that guild ${channel.guild.id} is out of threads`));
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
    const dmsClosed = isDiscordError(error, RESTJSONErrorCodes.CannotSendMessagesToThisUser);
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
  const config = await getGuildModmail(guild.id);
  const [user, blocked] = await Promise.all([client.users.fetch(talk.userId).catch(() => null), isBlocked(guild.id, talk.userId)]);
  await user
    ?.send(buildGoodbye(guild, talk, { rating: config?.rating ?? false, isBlocked: blocked }, t))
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
