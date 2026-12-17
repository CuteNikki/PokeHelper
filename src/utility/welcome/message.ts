import {
  calculateUserDefaultAvatarIndex,
  type Guild,
  type GuildMember,
  type Message,
  type MessageMentionOptions,
  type PartialGuildMember,
  type PermissionsString,
  type SendableChannels,
  SnowflakeUtil,
} from 'discord.js';
import { t } from 'i18next';

import { getLevelFromXP, getUserLevelingData } from 'database/leveling';
import { getWelcomeMessage, type WelcomeKind } from 'database/welcome';

import { findMember } from 'utility/discord';
import { guildTranslate, type Translate } from 'utility/i18next';
import type { CardProblem } from 'utility/cards/card';
import { cardPermissions, drawCards, postableIn } from 'utility/cards/message';
import { buildCustomMessage } from 'utility/messages/build';
import { countText, isEmptyContent, replaceBoxes } from 'utility/messages/content';
import { logFailure, type ResponsePayload } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';
import { ThemeColors } from 'utility/theme';
import { defaultWelcomeContent, type FilledContent, fillWelcomeContent, templatesOf, type WelcomeContent, welcomeDefaultText } from 'utility/welcome/content';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

export const WELCOME_KINDS: WelcomeKind[] = ['welcome', 'leave'];
export const isWelcomeKind = (value: string): value is WelcomeKind => (WELCOME_KINDS as string[]).includes(value);

/** The color of each kind while none is set: green for someone coming, red for someone going. */
export const DEFAULT_WELCOME_COLORS: Record<WelcomeKind, number> = { welcome: ThemeColors.success, leave: ThemeColors.error };

/** The permissions the bot needs in the channel to post the messages. */
export const WELCOME_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];

/** The pictures' size. Big enough for a banner across the message, which is the largest they're shown. */
const IMAGE_SIZE = 1024;

/** The level of a member, only looked up when the text asks for it. */
/** Someone's level and all their XP, none for someone who has none. */
async function levelOf(guildId: string, userId: string): Promise<{ level: number; xp: number }> {
  const data = await getUserLevelingData(guildId, userId).catch(() => null);
  return data ? { level: getLevelFromXP(data.xp), xp: data.xp } : { level: 0, xp: 0 };
}

/** Whether any of the texts asks for the level. */
const needsLevel = (texts: string[]) => texts.some((text) => text.toLowerCase().includes('{user.level'));

/** Everything the placeholders can say about a server. */
const serverValues = (guild: Guild): PlaceholderValues['server'] => ({
  id: guild.id,
  name: guild.name,
  description: guild.description,
  icon: guild.iconURL({ size: IMAGE_SIZE }),
  banner: guild.bannerURL({ size: IMAGE_SIZE }),
  ownerId: guild.ownerId,
  createdAt: guild.createdTimestamp,
  rulesChannelId: guild.rulesChannelId,
  vanityCode: guild.vanityURLCode,
  boosts: guild.premiumSubscriptionCount ?? 0,
  boostLevel: guild.premiumTier,
  channels: guild.channels.cache.filter((channel) => !channel.isThread()).size,
  roles: guild.roles.cache.size,
  emojis: guild.emojis.cache.size,
  memberCount: guild.memberCount,
});

/** Everything the placeholders can say about a member and their server. */
export async function placeholderValues(member: GuildMember | PartialGuildMember, texts: string[]): Promise<PlaceholderValues> {
  const { guild } = member;
  // Someone who left while the bot didn't know them comes without roles
  const roleIds = member.partial
    ? []
    : member.roles.cache
        .filter((role) => role.id !== guild.id)
        .sort((a, b) => b.position - a.position)
        .map((role) => role.id);

  return {
    user: {
      id: member.id,
      name: member.displayName,
      username: member.user.username,
      avatar: member.displayAvatarURL({ size: IMAGE_SIZE }),
      createdAt: member.user.createdTimestamp,
      joinedAt: member.joinedTimestamp,
      roleIds,
      ...(needsLevel(texts) ? await levelOf(guild.id, member.id) : { level: null }),
    },
    server: serverValues(guild),
    now: Date.now(),
  };
}

/** The same about someone who may have left the server since, or deleted their account, as far as Discord still knows them. */
export async function placeholderValuesOf(guild: Guild, userId: string, texts: string[]): Promise<PlaceholderValues> {
  const member = await findMember(guild, userId);
  if (member) return placeholderValues(member, texts);
  const user = await guild.client.users.fetch(userId).catch(() => null);
  return {
    user: {
      id: userId,
      name: user?.displayName ?? userId,
      username: user?.username ?? userId,
      avatar: user?.displayAvatarURL({ size: IMAGE_SIZE }) ?? guild.client.rest.cdn.defaultAvatar(calculateUserDefaultAvatarIndex(userId)),
      createdAt: SnowflakeUtil.timestampFrom(userId),
      joinedAt: null,
      roleIds: [],
      ...(needsLevel(texts) ? await levelOf(guild.id, userId) : { level: null }),
    },
    server: serverValues(guild),
    now: Date.now(),
  };
}

/** A built message, with what's wrong in its settings, which the preview warns about. */
export interface BuiltWelcomeMessage extends Pick<FilledContent, 'unknown' | 'missingPictures' | 'brokenLinks'> {
  payload: ResponsePayload;
  /** How long the text is, which counts toward the limit of the whole message. */
  textLength: number;
  /** The pictures a card couldn't load, like a background link that's gone, which it's drawn without. */
  cardProblems: CardProblem[];
}

/** The message for a member, in the server's language. Pinging is left to whoever sends it. */
export async function buildWelcomeMessage(
  member: GuildMember | PartialGuildMember,
  kind: WelcomeKind,
  content: WelcomeContent,
  t: Translate,
): Promise<BuiltWelcomeMessage> {
  const values = await placeholderValues(member, templatesOf(content, welcomeDefaultText(kind, t)));
  const filled = fillWelcomeContent(content, kind, values, t);
  // One that only had placeholders without a value would be empty, which Discord refuses
  const shown = isEmptyContent(filled.content) ? fillWelcomeContent(defaultWelcomeContent(), kind, values, t).content : filled.content;
  // Its cards are drawn for the member, which are its only uploads
  const cardProblems: CardProblem[] = [];
  const drawn = await drawCards(shown, values, t, member.user, cardProblems);

  return {
    // Its buttons are found by the kind of message. A box without a color has the one of its kind
    payload: buildCustomMessage(
      kind,
      replaceBoxes(drawn.content, (box) => ({ ...box, color: box.color ?? DEFAULT_WELCOME_COLORS[kind] })),
      drawn.files,
    ),
    cardProblems: [...new Set(cardProblems)],
    unknown: filled.unknown,
    missingPictures: filled.missingPictures,
    brokenLinks: filled.brokenLinks,
    textLength: countText(shown),
  };
}

/** Why the bot can't post a kind of message, or null if it can, with the channel it would post in. */
export function welcomeChannelProblem(
  guild: Guild,
  channelId: string | null,
  content: WelcomeContent | null = null,
): { problem: 'noChannel' | 'missingChannel' } | { problem: 'permissions'; missing: PermissionsString[] } | { problem: null; channel: SendableChannels } {
  if (!channelId) return { problem: 'noChannel' };
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isSendable()) return { problem: 'missingChannel' };
  const missing = missingBotPermissions(guild, channel.id, [...WELCOME_CHANNEL_PERMISSIONS, ...(content ? cardPermissions(content) : [])]);
  return missing.length > 0 ? { problem: 'permissions', missing } : { problem: null, channel };
}

/** Post a member's message in a channel the bot can post in, pinging who's allowed. Null if Discord refused it, which is logged. */
export async function postWelcomeMessage(
  channel: SendableChannels,
  member: GuildMember | PartialGuildMember,
  kind: WelcomeKind,
  content: WelcomeContent,
  allowedMentions: MessageMentionOptions,
): Promise<Message | null> {
  const { payload } = await buildWelcomeMessage(member, kind, content, guildTranslate(member.guild));
  return channel
    .send({ ...payload, allowedMentions })
    .catch(logFailure(t('system.welcome.failed', { kind, user: member.user.tag, id: member.id, guild: member.guild.id })));
}

/** Post the welcome or leave message of a member who joined or left, if the server has it on and the bot can post it. */
export async function sendWelcomeMessage(member: GuildMember | PartialGuildMember, kind: WelcomeKind): Promise<void> {
  if (member.id === member.client.user.id) return;

  const settings = await getWelcomeMessage(member.guild.id, kind);
  if (!settings?.enabled) return;
  if (member.user.bot && !settings.bots) return;

  // The panel warns about a missing channel or permissions, so they're not logged for every member
  const target = welcomeChannelProblem(member.guild, settings.channelId);
  if (target.problem !== null) return;

  // Only a new member is pinged, never roles or @everyone in the text, and nobody by a leave message
  await postWelcomeMessage(
    target.channel,
    member,
    kind,
    postableIn(member.guild, target.channel.id, settings.content),
    kind === 'welcome' ? { users: [member.id] } : { parse: [] },
  );
}
