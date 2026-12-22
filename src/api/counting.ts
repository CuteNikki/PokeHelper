import { createHash } from 'node:crypto';

import { ChannelType, SnowflakeUtil, type Guild } from 'discord.js';

import type { Access } from 'api/access';
import { asBoolean, asFields, asSnowflake, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { addressAnswer } from 'api/leaderboardAddress';
import type { CountingAnswer, CountingSettings } from 'api/types';

import { createCounting, getCounting, updateCounting } from 'database/counting';
import { ensureGuild } from 'database/guild';

import { COUNTING_CHANNEL_PERMISSIONS } from 'settings/counting';

import type { GuildCounting } from 'generated/prisma/client';
import { runCountingTask } from 'utility/counting/game';
import { countingChanges, LIVES } from 'utility/counting/settings';
import { missingBotPermissions } from 'utility/settings';

/** What the page shows before there's a game, which are the defaults of one, besides that it's off. */
const NO_GAME: CountingSettings = {
  enabled: false,
  channelId: null,
  maxLives: null,
  regenerateLives: false,
  allowMath: false,
  milestoneReactions: false,
  publicLeaderboard: false,
};

function asLives(value: unknown): number {
  if (typeof value !== 'number' || !LIVES.includes(value)) throw new ApiError('invalid');
  return value;
}

/** The settings as the page sends them, with everything in them checked except for whether the channel fits. */
export function asCountingSettings(value: unknown): CountingSettings {
  const sent = asFields(value);
  return {
    enabled: asBoolean(sent.enabled),
    channelId: orNull(asSnowflake)(sent.channelId),
    maxLives: orNull(asLives)(sent.maxLives),
    regenerateLives: asBoolean(sent.regenerateLives),
    allowMath: asBoolean(sent.allowMath),
    milestoneReactions: asBoolean(sent.milestoneReactions),
    publicLeaderboard: asBoolean(sent.publicLeaderboard),
  };
}

/** The saved settings. A channel that was deleted is none, so another one has to be picked before the game can go on. */
function settingsOf(guild: Guild, counting: GuildCounting | null): CountingSettings {
  if (!counting) return NO_GAME;
  const channelId = guild.channels.cache.has(counting.channelId) ? counting.channelId : null;
  const { enabled, maxLives, regenerateLives, allowMath, milestoneReactions, publicLeaderboard } = counting;
  return { enabled, channelId, maxLives, regenerateLives, allowMath, milestoneReactions, publicLeaderboard };
}

/** By what's in the settings, not by when they were changed, as every counted number is saved there too. */
const versionOf = (guild: Guild, counting: GuildCounting | null) =>
  createHash('sha256')
    .update(JSON.stringify(settingsOf(guild, counting)))
    .digest('hex');

const isBlocked = (guild: Guild, channelId: string) => missingBotPermissions(guild, channelId, COUNTING_CHANNEL_PERMISSIONS).length > 0;

export async function getCountingSettings({ guild }: Access): Promise<CountingAnswer> {
  const counting = await getCounting(guild.id);
  return {
    settings: settingsOf(guild, counting),
    version: versionOf(guild, counting),
    lives: LIVES,
    blockedChannels: guild.channels.cache.filter(({ id, type }) => type === ChannelType.GuildText && isBlocked(guild, id)).map(({ id }) => id),
    website: await addressAnswer(guild.id),
  };
}

/** Save the settings, which starts a game if there's none yet. */
export async function saveCountingSettings(access: Access, body: unknown): Promise<CountingAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const { channelId, ...settings } = asCountingSettings(input.settings);
  if (!channelId) throw new ApiError('noChannel');

  // In line with the messages that are checked, so a game can't change in the middle of one
  await runCountingTask(guild.id, async () => {
    const counting = await getCounting(guild.id);
    if (versionOf(guild, counting) !== version) throw new ApiError('outdated');
    // The one it's in already stays, as it may only be closed for a while
    if (channelId !== counting?.channelId && (guild.channels.cache.get(channelId)?.type !== ChannelType.GuildText || isBlocked(guild, channelId))) {
      throw new ApiError('channel');
    }

    const now = SnowflakeUtil.generate().toString();
    if (counting) {
      await updateCounting(guild.id, countingChanges(counting, { ...settings, channelId }, now));
    } else {
      await ensureGuild(guild.id);
      await createCounting(guild.id, { ...settings, channelId, livesLeft: settings.maxLives ?? 0, lastCheckedMessageId: now });
    }
  });
  return getCountingSettings(access);
}
