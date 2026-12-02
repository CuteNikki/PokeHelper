import {
  ContainerBuilder,
  type GuildMember,
  MediaGalleryBuilder,
  type PartialGuildMember,
  type PermissionsString,
  SectionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';
import { t } from 'i18next';

import { getLevelFromXP, getUserLevelingData } from 'database/leveling';
import { getGuildWelcome, type GuildWelcome } from 'database/welcome';

import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logFailure, messageOf, type ResponsePayload } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';
import { fillPlaceholders, isHttpsLink, type PlaceholderValues } from 'utility/welcome/placeholders';

export type WelcomeKind = 'welcome' | 'leave';
export const WELCOME_KINDS: WelcomeKind[] = ['welcome', 'leave'];

/** What's shown beside the text. */
export const THUMBNAIL_OPTIONS = ['member', 'server', 'none'] as const;
export type ThumbnailOption = (typeof THUMBNAIL_OPTIONS)[number];

/** The permissions the bot needs in the channel to post the messages. */
export const WELCOME_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];

/** The pictures' size. Big enough for a banner across the message, which is the largest they're shown. */
const IMAGE_SIZE = 1024;
const THUMBNAIL_SIZE = 256;

/** The settings of one kind of message. */
export interface WelcomeSettings {
  enabled: boolean;
  channelId: string | null;
  text: string | null;
  image: string | null;
  thumbnail: string;
  color: number | null;
  bots: boolean;
}

export const welcomeSettingsOf = (config: GuildWelcome, kind: WelcomeKind): WelcomeSettings =>
  kind === 'welcome'
    ? {
        enabled: config.welcomeEnabled,
        channelId: config.welcomeChannelId,
        text: config.welcomeText,
        image: config.welcomeImage,
        thumbnail: config.welcomeThumbnail,
        color: config.welcomeColor,
        bots: config.welcomeBots,
      }
    : {
        enabled: config.leaveEnabled,
        channelId: config.leaveChannelId,
        text: config.leaveText,
        image: config.leaveImage,
        thumbnail: config.leaveThumbnail,
        color: config.leaveColor,
        bots: config.leaveBots,
      };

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

/** A built message, with what's wrong in its settings, which the preview warns about. */
export interface BuiltWelcomeMessage {
  payload: ResponsePayload;
  /** Placeholders that don't exist, or with a style they don't take. */
  unknown: string[];
  /** The image setting, when it didn't give a picture, like {server.banner} on a server without a banner. */
  missingImage: string | null;
  /** How long the text is, which counts toward the limit of the whole message. */
  textLength: number;
}

/** The message for a member, in the server's language. Pinging is left to whoever sends it. */
export async function buildWelcomeMessage(
  member: GuildMember | PartialGuildMember,
  kind: WelcomeKind,
  settings: Pick<WelcomeSettings, 'text' | 'image' | 'thumbnail' | 'color'>,
  t: Translate,
): Promise<BuiltWelcomeMessage> {
  const template = settings.text ?? t(`welcome.defaults.${kind}`);
  const values = await placeholderValues(member, [template, settings.image ?? '']);

  const filled = fillPlaceholders(template, values, t);
  // A text that only had placeholders without a value would be empty, which Discord refuses
  const text = shorten(filled.text.trim() || fillPlaceholders(t(`welcome.defaults.${kind}`), values, t).text, DiscordLimits.messageTextLength);

  const image = settings.image ? fillPlaceholders(settings.image, values, t) : null;
  const imageUrl = image && isHttpsLink(image.text.trim()) ? image.text.trim() : null;

  const thumbnail =
    settings.thumbnail === 'member'
      ? member.displayAvatarURL({ extension: 'png', size: THUMBNAIL_SIZE })
      : settings.thumbnail === 'server'
        ? member.guild.iconURL({ extension: 'png', size: THUMBNAIL_SIZE })
        : null;

  const container = new ContainerBuilder().setAccentColor(settings.color ?? ThemeColors.info);
  const textDisplay = new TextDisplayBuilder().setContent(text);
  if (thumbnail) {
    container.addSectionComponents(new SectionBuilder().addTextDisplayComponents(textDisplay).setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnail)));
  } else {
    container.addTextDisplayComponents(textDisplay);
  }
  if (imageUrl) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems((item) => item.setURL(imageUrl)));

  return {
    payload: messageOf(container),
    unknown: [...new Set([...filled.unknown, ...(image?.unknown ?? [])])],
    missingImage: settings.image && !imageUrl ? settings.image : null,
    textLength: text.length,
  };
}

/** Post the welcome or leave message of a member who joined or left, if the server has it on and the bot can post it. */
export async function sendWelcomeMessage(member: GuildMember | PartialGuildMember, kind: WelcomeKind): Promise<void> {
  const { guild } = member;
  if (member.id === member.client.user.id) return;

  const config = await getGuildWelcome(guild.id);
  if (!config) return;
  const settings = welcomeSettingsOf(config, kind);
  if (!settings.enabled || !settings.channelId) return;
  if (member.user.bot && !settings.bots) return;

  const channel = guild.channels.cache.get(settings.channelId);
  // The panel warns about missing permissions, so they're not logged for every member
  if (!channel?.isSendable() || missingBotPermissions(guild, channel.id, WELCOME_CHANNEL_PERMISSIONS).length > 0) return;

  const { payload } = await buildWelcomeMessage(member, kind, settings, guildTranslate(guild));
  await channel
    // Only a new member is pinged, never roles or @everyone in the text, and nobody by a leave message
    .send({ ...payload, allowedMentions: kind === 'welcome' ? { users: [member.id] } : { parse: [] } })
    .catch(logFailure(t('system.welcome.failed', { kind, user: member.user.tag, id: member.id, guild: guild.id })));
}
