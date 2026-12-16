import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { blockedPostChannels, checkKnownChannels, checkOpenChannel } from 'api/checks';
import { asBoolean, asFields, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import type { StarboardAnswer, StarboardSettings } from 'api/types';

import { getOrCreateGuildStarboard, saveGuildStarboard, type GuildStarboard } from 'database/starboard';

import { DiscordLimits } from 'utility/discordLimits';
import { MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import { serverEmojis } from 'utility/emojis';
import { DEFAULT_STAR_EMOJI, DEFAULT_THRESHOLD, MAX_THRESHOLD, STARBOARD_CHANNEL_PERMISSIONS } from 'utility/starboard';

const asIds = asUniqueList(asSnowflake, DiscordLimits.selectOptions, (id) => id);

function asThreshold(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_THRESHOLD) throw new ApiError('invalid');
  return value;
}

/** The settings as the page sends them, with everything in them checked except for whether the server's channels and emoji fit. */
export function asStarboardSettings(value: unknown): StarboardSettings {
  const sent = asFields(value);
  return {
    enabled: asBoolean(sent.enabled),
    channelId: orNull(asSnowflake)(sent.channelId),
    emoji: asText(MAX_EMOJI_LENGTH)(sent.emoji),
    threshold: asThreshold(sent.threshold),
    ignoredChannels: asIds(sent.ignoredChannels),
  };
}

const settingsOf = (starboard: GuildStarboard): StarboardSettings => ({
  enabled: starboard.enabled,
  channelId: starboard.channelId,
  emoji: starboard.emoji ?? DEFAULT_STAR_EMOJI,
  threshold: starboard.threshold ?? DEFAULT_THRESHOLD,
  ignoredChannels: starboard.ignoredChannelIds,
});

/** Refuse an emoji that can't be reacted with, besides the one that was already there, which may be deleted by now. */
function checkEmoji(guild: Guild, emoji: string, current: string) {
  if (emoji !== current && parseEmoji(emoji, serverEmojis(guild)) === null) throw new ApiError('emoji');
}

const page = createSettingsPage<GuildStarboard, StarboardSettings>({
  load: getOrCreateGuildStarboard,
  settingsOf,
  asSettings: asStarboardSettings,
  check({ guild }, settings, current) {
    checkOpenChannel(guild, settings.channelId, current.channelId, STARBOARD_CHANNEL_PERMISSIONS);
    checkEmoji(guild, settings.emoji, current.emoji);
    checkKnownChannels(guild, settings.ignoredChannels, current.ignoredChannels);
  },
  // The defaults are saved as none, like by the command, so they're the bot's if it ever changes them
  save: (guildId, { emoji, threshold, ignoredChannels, ...settings }, { updatedAt }) =>
    saveGuildStarboard(
      guildId,
      {
        ...settings,
        emoji: emoji === DEFAULT_STAR_EMOJI ? null : emoji,
        threshold: threshold === DEFAULT_THRESHOLD ? null : threshold,
        ignoredChannelIds: ignoredChannels,
      },
      updatedAt,
    ),
});

const withServer = ({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): StarboardAnswer => ({
  ...saved,
  limits: { threshold: MAX_THRESHOLD, ignored: DiscordLimits.selectOptions },
  blockedChannels: blockedPostChannels(guild, STARBOARD_CHANNEL_PERMISSIONS),
});

export const getStarboardSettings = async (access: Access) => withServer(access, await page.get(access));
export const saveStarboardSettings = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
