import { type Client, escapeMarkdown, type Guild, type Message, type MessageComponentInteraction } from 'discord.js';

import { getActiveModmail, getBlockingGuildIds, getMessageByDm, getOpenTalks, getSentDmIds, type ModmailTalk } from 'database/modmail';

import { findMember } from 'utility/discord';
import { MINUTE, SECOND } from 'utility/duration';
import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { modmailProblem } from 'utility/modmail/access';
import { passToStaff } from 'utility/modmail/relay';
import { closeIfGone, startTalk } from 'utility/modmail/talks';
import { buildServerQuestion, modmailNotice } from 'utility/modmail/view';
import { KeyedQueue } from 'utility/queue';
import { type BurstLimit, takeBurst, takeCooldown, waitMessage } from 'utility/rateLimit';

/**
 * DMs to the bot. With one conversation open they go right to it. Without one, or with several, the bot asks which server they're for, so
 * nothing gets to a server's staff that wasn't meant for them.
 */

/** Someone's DMs are handled one at a time, so they arrive in order. */
const queue = new KeyedQueue();

/** As much as someone types quickly. More is spam, which would fill up the staff's thread. */
const DM_LIMIT: BurstLimit = { uses: 10, window: 30 * SECOND };
/** How long the bot waits with asking the same again, or with saying again that there's nobody to write to. */
const QUESTION_TIME = 10 * MINUTE;
/** The most DMs that wait for an answer to which server they're for. */
const MAX_WAITING = 50;

/** Until when each person was asked which server their DMs are for, as what they write meanwhile is sent along with the first. */
const asked = new Map<string, number>();
/** Past this many people, those whose question is over are forgotten. */
const SWEEP_AT = 1_000;

function setAsked(userId: string, now = Date.now()) {
  if (asked.size > SWEEP_AT) for (const [id, until] of asked) if (until <= now) asked.delete(id);
  asked.set(userId, now + QUESTION_TIME);
}
export const forgetQuestion = (userId: string) => asked.delete(userId);

/** The servers whose staff someone can write to: they're on it, it takes modmail and didn't block them. By name. */
async function writableGuilds(client: Client, userId: string): Promise<Guild[]> {
  const [configs, blocking] = await Promise.all([getActiveModmail(), getBlockingGuildIds(userId)]);
  const guilds = configs.flatMap((config) => {
    const guild = client.guilds.cache.get(config.guildId);
    return guild && !blocking.has(guild.id) && !modmailProblem(guild, config) ? [guild] : [];
  });
  const members = await Promise.all(guilds.map((guild) => findMember(guild, userId)));
  return guilds.filter((_, index) => members[index]).sort((a, b) => a.name.localeCompare(b.name));
}

/** The open conversation a DM is for, or null if they have to say: the one it replies to, or the only one. */
async function talkFor(message: Message, open: ModmailTalk[]): Promise<ModmailTalk | null> {
  const answered = message.reference?.messageId ? await getMessageByDm(message.reference.messageId) : null;
  // A reply to a closed conversation is only for the open one if that's with the same server
  if (answered) return open.find((talk) => talk.guildId === answered.talk.guildId) ?? null;
  return open.length === 1 ? open[0]! : null;
}

export const handleDirectMessage = (message: Message) =>
  queue.run(message.author.id, async () => {
    const { author: user, client } = message;
    const freeAt = takeBurst(`modmail:${user.id}`, DM_LIMIT);
    if (freeAt !== null) {
      if (takeCooldown('modmail-wait', user.id, DM_LIMIT.window / SECOND) === null)
        await message.reply(modmailNotice(waitMessage(freeAt, await languageOf(client, user.id)), 'warning'));
      return;
    }

    const open = (await getOpenTalks(user.id)).filter((talk) => client.guilds.cache.has(talk.guildId));
    const talk = await talkFor(message, open);
    // One whose thread is gone is over, so they're asked where this goes like without one
    if (talk && !(await closeIfGone(client, talk))) return void (await passToStaff(client.guilds.cache.get(talk.guildId)!, talk, message));

    // Sent along with the message before it, once they picked a server for that
    if ((asked.get(user.id) ?? 0) > Date.now()) return;
    const guilds = await guildsToWriteTo(client, user.id);
    setAsked(user.id);
    const t = guildTranslate(guilds[0] ?? sharedGuild(client, user.id));
    await message.reply(guilds.length > 0 ? buildServerQuestion(guilds, message.id, t) : modmailNotice(t('modmail.pick.nowhere'), 'info'));
  });

/** A server someone is on, as far as the bot remembers. DMs don't say someone's language, so it's guessed from there. */
const sharedGuild = (client: Client, userId: string) => client.guilds.cache.find((guild) => guild.members.cache.has(userId));

async function languageOf(client: Client, userId: string): Promise<Translate> {
  const [talk] = await getOpenTalks(userId);
  return guildTranslate((talk && client.guilds.cache.get(talk.guildId)) ?? sharedGuild(client, userId));
}

/** What someone wrote since a DM, that one included, that wasn't sent on yet. */
async function waitingMessages(interaction: MessageComponentInteraction, messageId: string): Promise<Message[]> {
  const channel = await interaction.user.createDM();
  const since = await channel.messages.fetch({ after: String(BigInt(messageId) - 1n), limit: MAX_WAITING });
  const own = [...since.filter((message) => message.author.id === interaction.user.id).values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  const sent = await getSentDmIds(own.map((message) => message.id));
  return own.filter((message) => !sent.has(message.id));
}

/** They picked the server their DMs are for: start the conversation if there's none, and send them on. The question becomes the answer. */
export async function sendWaiting(interaction: MessageComponentInteraction, messageId: string, guildId: string) {
  await interaction.deferUpdate();
  const t = getTranslate(interaction.locale);
  const { user, client } = interaction;
  await queue.run(user.id, async () => {
    const guild = client.guilds.cache.get(guildId);
    const started = guild ? await startTalk(guild, user) : null;
    forgetQuestion(user.id);
    if (!guild || !started || 'problem' in started) {
      const problem = started && 'problem' in started ? started.problem : 'unavailable';
      return interaction.editReply(modmailNotice(t(`modmail.problems.${problem}`), 'error'));
    }
    const messages = await waitingMessages(interaction, messageId);
    let arrived = 0;
    for (const message of messages) if (await passToStaff(guild, started.talk, message)) arrived++;
    // A new conversation starts with a greeting, which says enough, and a message that didn't arrive says so itself
    if (started.isNew || arrived < messages.length) return interaction.deleteReply();
    return interaction.editReply(modmailNotice(t('modmail.pick.sent', { server: escapeMarkdown(guild.name) }), 'success'));
  });
}

/** The servers someone can pick from to write to: those with an open conversation first, also when a new one couldn't be started there. */
export async function guildsToWriteTo(client: Client, userId: string): Promise<Guild[]> {
  const [open, writable] = await Promise.all([getOpenTalks(userId), writableGuilds(client, userId)]);
  const inTalk = open.flatMap((talk) => client.guilds.cache.get(talk.guildId) ?? []);
  return [...new Set([...inTalk, ...writable])];
}
