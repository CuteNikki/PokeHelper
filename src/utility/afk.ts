import {
  ContainerBuilder,
  type Message,
  messageLink,
  SeparatorBuilder,
  SeparatorSpacingSize,
  subtext,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  type User,
  userMention,
} from 'discord.js';

import { addAfkMention, type AfkMention, type AfkStatus, clearAfk, getAfkUsers, setAfk } from 'database/afk';

import { DAY, formatDuration, MINUTE } from 'utility/duration';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/** The most characters of why someone is away, short enough for a one line notice. */
export const MAX_AFK_REASON_LENGTH = 100;
/** How long after going away messages don't set someone back, like a "good night" sent right after. */
export const AFK_GRACE = MINUTE;
/** How long a channel isn't told again that someone is away, so a busy chat isn't flooded with the same notice. */
const NOTICE_COOLDOWN = 5 * MINUTE;
/** The most mentions kept for someone, which are listed in a DM when they're back. */
const MAX_MENTIONS = 20;
/** Notices sent this long ago are forgotten, so the cooldowns don't pile up. */
const NOTICE_MEMORY = DAY;

/** Everyone who's away, so messages are checked without asking the database. Loaded when the bot starts, see {@link loadAfkUsers}. */
const away = new Map<string, AfkStatus>();
/** When each channel was last told that someone is away, by `channel:user`. */
const noticed = new Map<string, number>();

export async function loadAfkUsers() {
  const users = await getAfkUsers();
  away.clear();
  for (const [userId, status] of users) away.set(userId, status);
  logger.info(`Loaded ${users.size} users who are away`);
}

/** Whether someone is away, from what's loaded. */
export const isAfk = (userId: string) => away.has(userId);

/** Set someone away everywhere, or change why while they are. Returns since when they're away. */
export async function goAfk(userId: string, reason: string | null): Promise<Date> {
  const since = await setAfk(userId, reason);
  away.set(userId, { since, reason });
  return since;
}

/** Set someone back from the website, which already showed who mentioned them, so nothing is sent. */
export async function setBack(userId: string) {
  const status = away.get(userId);
  away.delete(userId);
  await clearAfk(userId).catch((error: unknown) => {
    // Still away in the database, so put it back, unless they went away again meanwhile
    if (status && !away.has(userId)) away.set(userId, status);
    throw error;
  });
}

/** Forget someone's away status here, once their data was deleted. */
export const forgetAfk = (userId: string) => away.delete(userId);

/** The notice that people someone mentioned are away: each with why and since when. In the server's language. */
export function buildAfkNotice(people: [userId: string, status: AfkStatus][], t: Translate): ResponsePayload {
  const lines = people.map(([userId, status]) => {
    const since = time(status.since, TimestampStyles.RelativeTime);
    const user = userMention(userId);
    return status.reason
      ? t('afk.notice.withReason', { user, since, reason: shorten(status.reason, MAX_AFK_REASON_LENGTH) })
      : t('afk.notice.noReason', { user, since });
  });
  return quietMessageOf(
    new ContainerBuilder().setAccentColor(ThemeColors.info).addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n'))),
  );
}

/** The list of messages that mentioned someone while they were away, newest first, for their DMs. */
export function buildMentionList(mentions: AfkMention[], t: Translate): ResponsePayload {
  const lines = mentions.map((mention) =>
    t('afk.back.mention', {
      user: userMention(mention.authorId),
      url: messageLink(mention.channelId, mention.messageId, mention.guildId),
      when: time(mention.createdAt, TimestampStyles.RelativeTime),
    }),
  );
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('afk.back.listTitle', { count: mentions.length })))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')));
  if (mentions.length >= MAX_MENTIONS)
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(subtext(t('afk.back.listLimit', { max: MAX_MENTIONS }))));
  return quietMessageOf(container);
}

/**
 * Set someone back, send them who mentioned them meanwhile in their DMs, and build the welcome back, in the given language.
 * Null if they weren't away.
 */
export async function comeBack(user: User, t: Translate): Promise<ResponsePayload | null> {
  // Taken out first, so their next message, which may come in before the database answers, doesn't do it again
  const status = away.get(user.id);
  away.delete(user.id);
  const cleared = await clearAfk(user.id).catch((error: unknown) => {
    // Still away in the database, so put it back, or they would stay away there with nothing noticing until a restart. Unless they
    // went away again meanwhile, whose status is newer
    if (status && !away.has(user.id)) away.set(user.id, status);
    throw error;
  });
  if (!cleared) return null;

  let listSent = false;
  if (cleared.mentions.length > 0) {
    // The list can be from any server, so it goes to their DMs, not into a channel
    listSent = await user
      .send(buildMentionList(cleared.mentions, t))
      .then(() => true)
      .catch(() => false);
  }

  const lines = [t('afk.back.welcome', { user: userMention(user.id), duration: formatDuration(Date.now() - cleared.status.since.getTime(), t) })];
  if (cleared.mentions.length > 0) {
    lines.push(t(listSent ? 'afk.back.mentionsSent' : 'afk.back.mentionsNotSent', { count: cleared.mentions.length }));
  }
  return quietMessageOf(
    new ContainerBuilder().setAccentColor(ThemeColors.success).addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n'))),
  );
}

/** Someone who was away sent a message: set them back and welcome them in its channel. */
async function welcomeBack(message: Message<true>) {
  const welcome = await comeBack(message.author, guildTranslate(message.guild));
  if (!welcome) return;
  await message
    .reply({ ...welcome, allowedMentions: { parse: [], repliedUser: false } })
    .catch((error: unknown) => logger.debug(error, `Couldn't welcome ${message.author.id} back in channel ${message.channelId}`));
}

/** Note who of the people a message mentioned are away, and tell the channel, unless it was told about them a moment ago. */
async function noteMentions(message: Message<true>) {
  // Only members of this server, as being away is for every server at once, and a mention by ID of someone who isn't here would tell
  // a server they're not in that they're away and why
  const mentioned = [...message.mentions.users.values()].filter(
    (user) => user.id !== message.author.id && away.has(user.id) && Boolean(message.mentions.members?.has(user.id)),
  );
  if (mentioned.length === 0) return;

  const now = Date.now();
  for (const [key, at] of noticed) if (now - at > NOTICE_MEMORY) noticed.delete(key);

  for (const user of mentioned) {
    await addAfkMention(
      { userId: user.id, authorId: message.author.id, guildId: message.guildId, channelId: message.channelId, messageId: message.id },
      MAX_MENTIONS,
    ).catch((error: unknown) => logger.error(error, `Failed to note a mention of ${user.id}, who is away`));
  }

  // Read after saving, as someone can have come back meanwhile, who isn't away to tell about anymore
  const toTell = mentioned
    .map((user): [string, AfkStatus | undefined] => [user.id, away.get(user.id)])
    .filter((entry): entry is [string, AfkStatus] => entry[1] !== undefined && now - (noticed.get(`${message.channelId}:${entry[0]}`) ?? 0) > NOTICE_COOLDOWN);
  if (toTell.length === 0) return;
  for (const [userId] of toTell) noticed.set(`${message.channelId}:${userId}`, now);
  const notice = buildAfkNotice(toTell, guildTranslate(message.guild));
  await message
    .reply({ ...notice, allowedMentions: { parse: [], repliedUser: false } })
    .catch((error: unknown) => logger.debug(error, `Couldn't say who is away in channel ${message.channelId}`));
}

/** A message in a server: whoever sent it is back if they were away, and people it mentions who are away are noted. */
export async function handleAfkMessage(message: Message<true>) {
  if (message.author.bot) return;
  const status = away.get(message.author.id);
  if (status && Date.now() - status.since.getTime() > AFK_GRACE) {
    await welcomeBack(message).catch((error: unknown) => logger.error(error, `Failed to set ${message.author.id} back from being away`));
  }
  await noteMentions(message).catch((error: unknown) => logger.error(error, `Failed to tell channel ${message.channelId} who is away`));
}
