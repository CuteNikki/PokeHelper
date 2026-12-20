import { ChannelType } from 'discord.js';

import type { Access } from 'api/access';
import { blockedChannels, checkChannelFor } from 'api/checks';
import { asBoolean, asFields, asOneOf, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import type { StatsAnswer, StatsChannelSettings, StatsPageSettings } from 'api/types';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { ensureGuild } from 'database/guild';
import { createStatsChannel, deleteStatsChannel, getStatsChannels, updateStatsChannel, type StatsChannel } from 'database/statsChannels';

import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { cacheAllMembers } from 'utility/logs/members';
import {
  countFor,
  COUNT_PLACEHOLDER,
  defaultStatsName,
  makeStatsChannel,
  MAX_STATS_CHANNELS,
  MAX_STATS_NAME_LENGTH,
  missingStatsPermissions,
  refreshStatsChannels,
  STATS_KINDS,
  STATS_PERMISSIONS,
} from 'utility/statsChannels';

/** The longest ID of a stats channel, which is made up by the page for new ones. */
const MAX_ID_LENGTH = 40;

const asChannels = asUniqueList(
  (value): StatsChannelSettings => {
    const sent = asFields(value);
    const kind = asOneOf(STATS_KINDS)(sent.kind);
    const name = asText(MAX_STATS_NAME_LENGTH)(sent.name).trim();
    const roleId = orNull(asSnowflake)(sent.roleId);
    // Like in Discord: a name says where its number goes, and counting a role's members needs the role
    if (!name.includes(COUNT_PLACEHOLDER) || (kind === 'role' && !roleId)) throw new ApiError('invalid');
    return {
      id: asText(MAX_ID_LENGTH)(sent.id),
      channelId: orNull(asSnowflake)(sent.channelId),
      kind,
      roleId: kind === 'role' ? roleId : null,
      name,
      categoryId: orNull(asSnowflake)(sent.categoryId),
    };
  },
  MAX_STATS_CHANNELS,
  ({ id }) => id,
);

const asStatsSettings = (value: unknown): StatsPageSettings => {
  const sent = asFields(value);
  return { enabled: asBoolean(sent.enabled), channels: asChannels(sent.channels) };
};

interface Saved {
  enabled: boolean;
  rows: StatsChannel[];
}

const page = createSettingsPage<Saved, StatsPageSettings>({
  async load(guildId) {
    const [{ statsChannelsEnabled }, rows] = await Promise.all([getFeatureSwitches(guildId), getStatsChannels(guildId)]);
    return { enabled: statsChannelsEnabled, rows };
  },
  settingsOf: ({ enabled, rows }) => ({
    enabled,
    channels: rows.map(({ id, channelId, kind, roleId, name }) => ({ id, channelId, kind, roleId, name, categoryId: null })),
  }),
  asSettings: asStatsSettings,
  check({ guild }, { channels }, current) {
    for (const { id, channelId, kind, roleId, categoryId } of channels) {
      const before = current.channels.find((entry) => entry.id === id);
      // A saved one keeps its channel, and only new ones are made somewhere
      if (before ? channelId !== before.channelId : channelId !== null) throw new ApiError('invalid');
      if (kind === 'role' && roleId !== before?.roleId && !guild.roles.cache.has(roleId ?? '')) throw new ApiError('role');
      if (!before) {
        checkChannelFor(guild, categoryId, null, [ChannelType.GuildCategory], STATS_PERMISSIONS);
        if (missingStatsPermissions(guild, categoryId).length > 0) throw new ApiError('channel');
      }
    }
  },
  async save(guildId, { enabled, channels }, saved, { guild }) {
    await ensureGuild(guildId);
    const t = guildTranslate(guild);
    const removed = saved.rows.filter((row) => !channels.some((entry) => entry.id === row.id));
    for (const row of removed) {
      await deleteStatsChannel(row.id, guild.channels.cache.get(row.channelId)?.name ?? t(`statsChannels.kinds.${row.kind}`));
      await guild.channels.cache
        .get(row.channelId)
        ?.delete('Stats channel deleted')
        .catch((error: unknown) => logger.warn(error, `Failed to delete stats channel ${row.channelId} in guild ${guildId}`));
    }

    const changed: StatsChannel[] = [];
    for (const { id, channelId, kind, roleId, name, categoryId } of channels) {
      if (channelId) {
        const before = saved.rows.find((row) => row.id === id);
        if (before && (before.kind !== kind || before.roleId !== roleId || before.name !== name))
          changed.push(await updateStatsChannel(id, { kind, roleId, name }));
        continue;
      }
      const channel = await makeStatsChannel(guild, { kind, roleId, name }, categoryId).catch((error: unknown) => {
        logger.warn(error, `Failed to make a stats channel in guild ${guildId}`);
        throw new ApiError('failed');
      });
      await createStatsChannel(guildId, { channelId: channel.id, kind, roleId, name }, channel.name);
    }

    if (enabled !== saved.enabled) await setFeatureSwitch(guildId, 'statsChannelsEnabled', enabled);
    // Turned back on, all of them are brought up to date, else the ones that changed
    await refreshStatsChannels(guild, enabled && !saved.enabled ? await getStatsChannels(guildId) : changed);
    return true;
  },
});

async function withServer({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): Promise<StatsAnswer> {
  await cacheAllMembers([guild]);
  const t = guildTranslate(guild);
  return {
    ...saved,
    limits: { channels: MAX_STATS_CHANNELS, name: MAX_STATS_NAME_LENGTH },
    counts: {
      members: countFor(guild, 'members', null),
      humans: countFor(guild, 'humans', null),
      bots: countFor(guild, 'bots', null),
      boosts: countFor(guild, 'boosts', null),
      roles: Object.fromEntries(guild.roles.cache.map((role) => [role.id, role.members.size])),
    },
    defaults: Object.fromEntries(STATS_KINDS.map((kind) => [kind, defaultStatsName(kind, t)])) as StatsAnswer['defaults'],
    blockedCategories: blockedChannels(guild, [ChannelType.GuildCategory], STATS_PERMISSIONS),
    canUseServer: missingStatsPermissions(guild, null).length === 0,
  };
}

export const getStats = async (access: Access) => withServer(access, await page.get(access));
export const saveStats = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
