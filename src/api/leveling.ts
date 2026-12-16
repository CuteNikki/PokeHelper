import { createHash } from 'node:crypto';

import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { checkChannel, checkRoles } from 'api/checks';
import { asBoolean, asFields, asListOf, asSnowflake, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import type { LevelingAnswer, LevelingMultiplier, LevelingSettings } from 'api/types';

import { ensureGuild } from 'database/guild';
import { getOrCreateGuildLevelingConfiguration, saveLevelingSettings } from 'database/leveling';

import { grantRewardToQualifiedMembers } from 'utility/leveling/rewards';
import { MAX_LEVEL, MAX_LIST, MAX_MULTIPLIER, MAX_MULTIPLIERS } from 'utility/leveling/rules';
import { logFailure } from 'utility/response';
import { MESSAGE_CHANNEL_TYPES } from 'utility/settings';

type Configuration = Awaited<ReturnType<typeof getOrCreateGuildLevelingConfiguration>>;

const invalid = () => new ApiError('invalid');

const asNumber =
  (isValid: (value: number) => boolean) =>
  (value: unknown): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || !isValid(value)) throw invalid();
    return value;
  };
const asLevel = asNumber((level) => Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL);
const asMultiplier = asNumber((multiplier) => multiplier > 0 && multiplier <= MAX_MULTIPLIER);

/** A list where nothing is there twice, by its ID. */
const asUniqueList =
  <T>(check: (value: unknown) => T, max: number, idOf: (entry: T) => string) =>
  (value: unknown): T[] => {
    const list = asListOf(check, max)(value);
    if (new Set(list.map(idOf)).size !== list.length) throw invalid();
    return list;
  };
const asIds = asUniqueList(asSnowflake, MAX_LIST, (id) => id);
const asMultipliers = asUniqueList(
  (value): LevelingMultiplier => {
    const { id, multiplier } = asFields(value);
    return { id: asSnowflake(id), multiplier: asMultiplier(multiplier) };
  },
  MAX_MULTIPLIERS,
  ({ id }) => id,
);
const asRewards = asUniqueList(
  (value) => {
    const { roleId, level } = asFields(value);
    return { roleId: asSnowflake(roleId), level: asLevel(level) };
  },
  MAX_LIST,
  ({ roleId }) => roleId,
);

/** The settings as the page sends them, with everything in them checked except for whether the server's channels and roles fit. */
export function asLevelingSettings(value: unknown): LevelingSettings {
  const sent = asFields(value);
  return {
    enabled: asBoolean(sent.enabled),
    voiceXp: asBoolean(sent.voiceXp),
    publicLeaderboard: asBoolean(sent.publicLeaderboard),
    levelUpMessages: asBoolean(sent.levelUpMessages),
    levelUpChannelId: orNull(asSnowflake)(sent.levelUpChannelId),
    rewards: asRewards(sent.rewards),
    channelMultipliers: asMultipliers(sent.channelMultipliers),
    roleMultipliers: asMultipliers(sent.roleMultipliers),
    winnersChannelId: orNull(asSnowflake)(sent.winnersChannelId),
    weeklyReward: orNull(asSnowflake)(sent.weeklyReward),
    weeklyResetMessages: asBoolean(sent.weeklyResetMessages),
    monthlyReward: orNull(asSnowflake)(sent.monthlyReward),
    monthlyResetMessages: asBoolean(sent.monthlyResetMessages),
    ignoredChannels: asIds(sent.ignoredChannels),
    enabledChannels: asIds(sent.enabledChannels),
    ignoredRoles: asIds(sent.ignoredRoles),
    enabledRoles: asIds(sent.enabledRoles),
  };
}

/** The saved settings as the page gets them, always in the same order. */
function settingsOf(config: Configuration): LevelingSettings {
  const multipliers = [...config.multipliers].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.targetId.localeCompare(b.targetId));
  const multipliersOf = (type: 'channel' | 'role') =>
    multipliers.filter((entry) => entry.type === type).map(({ targetId, multiplier }) => ({ id: targetId, multiplier }));
  return {
    enabled: config.enabled,
    voiceXp: config.voiceXp,
    publicLeaderboard: config.publicLeaderboard,
    levelUpMessages: config.levelUpMessages,
    levelUpChannelId: config.levelUpChannelId,
    rewards: config.rewards.map(({ roleId, level }) => ({ roleId, level })).sort((a, b) => a.level - b.level || a.roleId.localeCompare(b.roleId)),
    channelMultipliers: multipliersOf('channel'),
    roleMultipliers: multipliersOf('role'),
    winnersChannelId: config.winnersChannelId,
    weeklyReward: config.weeklyReward,
    weeklyResetMessages: config.weeklyResetMessages,
    monthlyReward: config.monthlyReward,
    monthlyResetMessages: config.monthlyResetMessages,
    ignoredChannels: config.ignoredChannels,
    enabledChannels: config.enabledChannels,
    ignoredRoles: config.ignoredRoles,
    enabledRoles: config.enabledRoles,
  };
}

/** By what's in the settings, not by when they were changed: the bot writes there too when a week ends, and a reward's change isn't noted there. */
const versionOf = (config: Configuration) =>
  createHash('sha256')
    .update(JSON.stringify(settingsOf(config)))
    .digest('hex');

async function load(guild: Guild) {
  await ensureGuild(guild.id);
  return getOrCreateGuildLevelingConfiguration(guild.id);
}

export async function getLeveling({ guild }: Access): Promise<LevelingAnswer> {
  const config = await load(guild);
  return {
    settings: settingsOf(config),
    version: versionOf(config),
    limits: { list: MAX_LIST, multipliers: MAX_MULTIPLIERS, level: MAX_LEVEL, multiplier: MAX_MULTIPLIER },
  };
}

/** Refuse channels, categories and roles the server doesn't have, besides the ones that were already there, which may be deleted by now. */
function checkTargets(guild: Guild, settings: LevelingSettings, current: LevelingSettings) {
  const channelsOf = (from: LevelingSettings) => [...from.ignoredChannels, ...from.enabledChannels, ...from.channelMultipliers.map(({ id }) => id)];
  const rolesOf = (from: LevelingSettings) => [...from.ignoredRoles, ...from.enabledRoles, ...from.roleMultipliers.map(({ id }) => id)];
  const isChannel = (id: string) => MESSAGE_CHANNEL_TYPES.some((type) => guild.channels.cache.get(id)?.type === type);
  const isRole = (id: string) => id !== guild.id && guild.roles.cache.has(id);

  const unknown = [
    ...channelsOf(settings).filter((id) => !isChannel(id) && !channelsOf(current).includes(id)),
    ...rolesOf(settings).filter((id) => !isRole(id) && !rolesOf(current).includes(id)),
  ];
  if (unknown.length > 0) throw invalid();
}

export async function saveLeveling(access: Access, body: unknown): Promise<LevelingAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const settings = asLevelingSettings(input.settings);
  const config = await load(guild);
  if (versionOf(config) !== version) throw new ApiError('outdated');

  const current = settingsOf(config);
  checkChannel(guild, settings.levelUpChannelId, current.levelUpChannelId);
  checkChannel(guild, settings.winnersChannelId, current.winnersChannelId);
  const only = (roleId: string | null) => (roleId === null ? [] : [roleId]);
  checkRoles(access, only(settings.weeklyReward), only(current.weeklyReward));
  checkRoles(access, only(settings.monthlyReward), only(current.monthlyReward));
  checkRoles(
    access,
    settings.rewards.map(({ roleId }) => roleId),
    current.rewards.map(({ roleId }) => roleId),
  );
  checkTargets(guild, settings, current);

  if (!(await saveLevelingSettings(guild.id, settings, (saved) => versionOf(saved) === version))) throw new ApiError('outdated');

  // Members who already reached the level get the role right away, like with /leveling-config, instead of only at their next message
  const changed = settings.rewards.filter(({ roleId, level }) => !current.rewards.some((reward) => reward.roleId === roleId && reward.level === level));
  void (async () => {
    for (const { roleId, level } of changed) {
      await grantRewardToQualifiedMembers(guild, roleId, level).catch(logFailure(`Failed to give reward role ${roleId} in guild ${guild.id}`));
    }
  })();
  return getLeveling(access);
}
