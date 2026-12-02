import {
  ContainerBuilder,
  type Guild,
  type GuildMember,
  type Message,
  type MessageMentionOptions,
  MediaGalleryBuilder,
  type PartialGuildMember,
  type PermissionsString,
  SectionBuilder,
  type SendableChannels,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';
import { t } from 'i18next';

import { getLevelFromXP, getUserLevelingData } from 'database/leveling';
import { getWelcomeMessage, type WelcomeKind, type WelcomeMessage } from 'database/welcome';

import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logFailure, messageOf, type ResponsePayload } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';
import { fillPlaceholders, isHttpsLink, type PlaceholderValues } from 'utility/welcome/placeholders';

export const WELCOME_KINDS: WelcomeKind[] = ['welcome', 'leave'];

/** The color of each kind while none is set: green for someone coming, red for someone going. */
export const DEFAULT_WELCOME_COLORS: Record<WelcomeKind, number> = { welcome: ThemeColors.success, leave: ThemeColors.error };

/** The permissions the bot needs in the channel to post the messages. */
export const WELCOME_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];

/** The pictures' size. Big enough for a banner across the message, which is the largest they're shown. */
const IMAGE_SIZE = 1024;

/** The level of a member, only looked up when the text asks for it. */
async function levelOf(member: GuildMember | PartialGuildMember): Promise<number> {
  const data = await getUserLevelingData(member.guild.id, member.id).catch(() => null);
  return data ? getLevelFromXP(data.xp) : 0;
}

/** Everything the placeholders can say about a member and their server. */
export async function placeholderValues(member: GuildMember | PartialGuildMember, texts: string[]): Promise<PlaceholderValues> {
  const { guild } = member;
  const needsLevel = texts.some((text) => text.toLowerCase().includes('{user.level'));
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
      level: needsLevel ? await levelOf(member) : null,
    },
    server: {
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
    },
    now: Date.now(),
  };
}

/** A picture setting filled in: its link, or null if it gave none, like {server.banner} on a server without a banner. */
function fillPicture(setting: string, values: PlaceholderValues, t: Translate) {
  const filled = fillPlaceholders(setting, values, t);
  const url = filled.text.trim();
  return { setting, url: isHttpsLink(url) ? url : null, unknown: filled.unknown };
}

/** A built message, with what's wrong in its settings, which the preview warns about. */
export interface BuiltWelcomeMessage {
  payload: ResponsePayload;
  /** Placeholders that don't exist, or with a style they don't take. */
  unknown: string[];
  /** The picture settings that didn't give a picture, like {server.banner} on a server without a banner. */
  missingPictures: string[];
  /** How long the text is, which counts toward the limit of the whole message. */
  textLength: number;
}

/** The message for a member, in the server's language. Pinging is left to whoever sends it. */
export async function buildWelcomeMessage(
  member: GuildMember | PartialGuildMember,
  kind: WelcomeKind,
  settings: Pick<WelcomeMessage, 'text' | 'image' | 'thumbnail' | 'color'>,
  t: Translate,
): Promise<BuiltWelcomeMessage> {
  const template = settings.text ?? t(`welcome.defaults.${kind}`);
  const values = await placeholderValues(member, [template, settings.image ?? '', settings.thumbnail ?? '']);

  const filled = fillPlaceholders(template, values, t);
  // A text that only had placeholders without a value would be empty, which Discord refuses
  const text = shorten(filled.text.trim() || fillPlaceholders(t(`welcome.defaults.${kind}`), values, t).text, DiscordLimits.messageTextLength);

  const image = settings.image ? fillPicture(settings.image, values, t) : null;
  const thumbnail = settings.thumbnail ? fillPicture(settings.thumbnail, values, t) : null;

  const container = new ContainerBuilder().setAccentColor(settings.color ?? DEFAULT_WELCOME_COLORS[kind]);
  const textDisplay = new TextDisplayBuilder().setContent(text);
  if (thumbnail?.url) {
    container.addSectionComponents(
      new SectionBuilder().addTextDisplayComponents(textDisplay).setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnail.url)),
    );
  } else {
    container.addTextDisplayComponents(textDisplay);
  }
  const imageUrl = image?.url;
  if (imageUrl) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems((item) => item.setURL(imageUrl)));

  return {
    payload: messageOf(container),
    unknown: [...new Set([...filled.unknown, ...(thumbnail?.unknown ?? []), ...(image?.unknown ?? [])])],
    missingPictures: [thumbnail, image].filter((picture) => picture !== null && !picture.url).map((picture) => picture!.setting),
    textLength: text.length,
  };
}

/** Why the bot can't post a kind of message, or null if it can, with the channel it would post in. */
export function welcomeChannelProblem(
  guild: Guild,
  channelId: string | null,
): { problem: 'noChannel' | 'missingChannel' } | { problem: 'permissions'; missing: PermissionsString[] } | { problem: null; channel: SendableChannels } {
  if (!channelId) return { problem: 'noChannel' };
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isSendable()) return { problem: 'missingChannel' };
  const missing = missingBotPermissions(guild, channel.id, WELCOME_CHANNEL_PERMISSIONS);
  return missing.length > 0 ? { problem: 'permissions', missing } : { problem: null, channel };
}

/** Post a member's message in a channel the bot can post in, pinging who's allowed. Null if Discord refused it, which is logged. */
export async function postWelcomeMessage(
  channel: SendableChannels,
  member: GuildMember | PartialGuildMember,
  kind: WelcomeKind,
  settings: WelcomeMessage,
  allowedMentions: MessageMentionOptions,
): Promise<Message | null> {
  const { payload } = await buildWelcomeMessage(member, kind, settings, guildTranslate(member.guild));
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
  await postWelcomeMessage(target.channel, member, kind, settings, kind === 'welcome' ? { users: [member.id] } : { parse: [] });
}
