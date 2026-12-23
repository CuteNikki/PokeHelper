import { type AnyThreadChannel, ChannelType, type Client, escapeMarkdown, type Guild, type Message, subtext } from 'discord.js';

import { forgetTalkMessages, getMessageByDm, getMessageInThread, type GuildModmail, type ModmailTalk, recordTalkMessage } from 'database/modmail';

import { fetchChannel, isDmRefused } from 'utility/discord';
import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { componentsOf, downloadFiles, isNote, postOf, readMessage } from 'utility/modmail/content';
import { limitOf, tellStaff } from 'utility/modmail/limits';
import { modmailNotice, senderLine } from 'utility/modmail/view';
import { editPosted, postAs } from 'utility/modmail/webhook';
import { KeyedQueue } from 'utility/queue';

/**
 * Passing messages on between a member's DMs and the staff's thread. What the member writes is posted under their name, and what the
 * staff write is sent by the bot. Which became which is saved, so edits, deletions and replies carry over.
 */

const queue = new KeyedQueue();
/**
 * What happens in a thread, or in someone's DMs, is passed on one after the other. So messages arrive in order, and an edit or deletion
 * right after sending waits until its message has arrived, instead of finding nothing to change.
 */
export const inOrder = <T>(channelId: string, run: () => Promise<T>) => queue.run(channelId, run);

/** Put on a message that arrived on the other side, on one that didn't, and on a staff's note, which stays in the thread. */
const REACTION = { sent: '✅', failed: '❌', note: '📝' } as const;

/** Mark a message with what happened to it. It says nothing important on its own, so failing is fine, like when the bot is blocked. */
const mark = (message: Message, reaction: keyof typeof REACTION) =>
  message.react(REACTION[reaction]).catch((error: unknown) => logger.debug(error, `Failed to mark the modmail message ${message.id}`));

/** A conversation's thread, or null if it's gone or Discord can't be asked. */
export async function findThread(client: Client, talk: Pick<ModmailTalk, 'threadId'>): Promise<AnyThreadChannel | null> {
  const channel = await fetchChannel(client, talk.threadId);
  return channel?.isThread() ? channel : null;
}

/** The message in the DMs a thread's message became or came from, for a reply to it. */
const dmOf = async (message: Message) => (message.reference?.messageId ? (await getMessageInThread(message.reference.messageId))?.dmMessageId : undefined);

/** The small line above a member's reply in the thread, with a link to the message it answers, as webhooks can't reply. */
async function replyLine(guild: Guild, message: Message): Promise<string | null> {
  const answered = message.reference?.messageId ? await getMessageByDm(message.reference.messageId) : null;
  if (!answered) return null;
  // It can be from an earlier conversation, which has a thread of its own
  const url = `https://discord.com/channels/${guild.id}/${answered.talk.threadId}/${answered.threadMessageId}`;
  return subtext(guildTranslate(guild)('modmail.message.replyTo', { url }));
}

/** Pass a member's DM on to the staff's thread, and mark it with whether it arrived. */
export async function passToStaff(guild: Guild, talk: ModmailTalk, message: Message): Promise<boolean> {
  const t = guildTranslate(guild);
  const passed = readMessage(message, t);
  if (!passed) {
    await message.reply(modmailNotice(t('modmail.message.nothingToSend'), 'warning'));
    return false;
  }
  let thread: AnyThreadChannel | null = null;
  try {
    thread = await findThread(guild.client, talk);
    if (!thread) throw new Error(`The modmail thread ${talk.threadId} is gone`);
    const posted = await postAs(thread, message.author, {
      ...postOf(passed, await replyLine(guild, message)),
      files: await downloadFiles(passed.files),
    });
    await recordTalkMessage({ talkId: talk.id, threadMessageId: posted.id, dmMessageId: message.id, fromMember: true }, message.createdAt);
    await mark(message, 'sent');
    return true;
  } catch (error) {
    const limit = limitOf(error);
    if (limit && thread?.parent?.type === ChannelType.GuildText) await tellStaff(thread.parent, limit);
    else logger.error(error, `Failed to pass a DM on to modmail #${talk.number} of guild ${guild.id}`);
    await mark(message, 'failed');
    await message.reply(modmailNotice(t('modmail.message.failed', { server: escapeMarkdown(guild.name) }), 'error')).catch(() => null);
    return false;
  }
}

/** Pass a staff's message in a thread on to the member, unless it's a note, and mark it with what happened. */
export async function passToMember(guild: Guild, talk: ModmailTalk, config: Pick<GuildModmail, 'showNames'> | null, message: Message<true>) {
  if (isNote(message.content)) return mark(message, 'note');
  const t = guildTranslate(guild);
  const passed = readMessage(message, t);
  if (!passed) {
    await mark(message, 'failed');
    return message.reply(modmailNotice(t('modmail.message.nothingToSend'), 'warning'));
  }
  try {
    const user = await guild.client.users.fetch(talk.userId);
    // Without settings anymore, names stay hidden, as nobody can say they should be shown
    const above = senderLine(guild, config?.showNames ? message.member : null, t);
    const answered = await dmOf(message);
    const sent = await user.send({
      ...componentsOf(passed, above),
      files: await downloadFiles(passed.files),
      allowedMentions: { parse: [] },
      ...(answered && { reply: { messageReference: answered, failIfNotExists: false } }),
    });
    await recordTalkMessage({ talkId: talk.id, threadMessageId: message.id, dmMessageId: sent.id, fromMember: false }, message.createdAt);
    await mark(message, 'sent');
  } catch (error) {
    const refused = isDmRefused(error);
    if (!refused) logger.error(error, `Failed to send a message of modmail #${talk.number} in guild ${guild.id}`);
    await mark(message, 'failed');
    await message.reply(modmailNotice(t(refused ? 'modmail.message.dmsClosed' : 'modmail.message.notSent'), 'error')).catch(() => null);
  }
}

/** A member edited a DM, so what was posted of it in the thread changes too. Files stay as they were sent. */
export async function carryMemberEdit(client: Client, message: Message) {
  const saved = await getMessageByDm(message.id);
  if (!saved?.fromMember || saved.talk.status !== 'open') return;
  const guild = client.guilds.cache.get(saved.talk.guildId);
  const thread = guild && (await findThread(client, saved.talk));
  if (!thread) return;
  const passed = readMessage(message, guildTranslate(guild));
  if (!passed) return;
  const above = await replyLine(guild, message);
  const post = postOf(passed, above);
  // A message can become one made of components, which has no content, but never go back
  const posted = await thread.messages.fetch(saved.threadMessageId);
  const hasComponents = posted.components.length > 0;
  await editPosted(thread, saved.threadMessageId, 'content' in post && !hasComponents ? post : { ...componentsOf(passed, above), content: null });
}

/** The staff edited a message in a thread, so the one the member got changes too, or is deleted when it became a note for the staff. */
export async function carryStaffEdit(guild: Guild, config: Pick<GuildModmail, 'showNames'> | null, message: Message<true>) {
  const saved = await getMessageInThread(message.id);
  if (!saved || saved.fromMember || saved.talk.status !== 'open') return;
  const dm = await (await guild.client.users.fetch(saved.talk.userId)).createDM();
  if (isNote(message.content)) {
    await dm.messages.delete(saved.dmMessageId);
    await forgetTalkMessages([message.id]);
    await message.reactions.cache.get(REACTION.sent)?.users.remove();
    return void (await mark(message, 'note'));
  }
  const t = guildTranslate(guild);
  const passed = readMessage(message, t);
  if (!passed) return;
  await dm.messages.edit(saved.dmMessageId, {
    ...componentsOf(passed, senderLine(guild, config?.showNames ? message.member : null, t)),
    allowedMentions: { parse: [] },
  });
}

/** A member deleted a DM, so it's taken out of the thread too. */
export async function carryMemberDeletion(client: Client, dmMessageId: string) {
  const saved = await getMessageByDm(dmMessageId);
  if (!saved?.fromMember || saved.talk.status !== 'open') return;
  await forgetTalkMessages([saved.threadMessageId]);
  await (await findThread(client, saved.talk))?.messages.delete(saved.threadMessageId);
}

/** Messages were deleted in a thread, so the ones the member got from the staff are deleted too. A bot can't delete the member's own. */
export async function carryThreadDeletion(client: Client, threadMessageIds: string[]) {
  for (const id of threadMessageIds) {
    // Each on its own, so one that fails doesn't keep the others
    try {
      const saved = await getMessageInThread(id);
      if (!saved) continue;
      if (!saved.fromMember && saved.talk.status === 'open') {
        const dm = await (await client.users.fetch(saved.talk.userId)).createDM();
        await dm.messages.delete(saved.dmMessageId);
      }
      await forgetTalkMessages([id]);
    } catch (error) {
      logger.warn(error, `Failed to carry over the deletion of the modmail message ${id}`);
    }
  }
}
