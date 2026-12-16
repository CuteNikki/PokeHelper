import { ChannelType, type PermissionsString } from 'discord.js';

import {
  enableGuildLeveling,
  getOrCreateGuildLevelingConfiguration,
  setLevelingMultiplier,
  setLevelingReward,
  updateGuildLevelingConfiguration,
} from 'database/leveling';

import type { GuildLevelingReward, LevelingMultiplier, MultiplierTarget, GuildLeveling } from 'generated/prisma/client';
import { formatNumber } from 'utility/duration';
import type { Translate } from 'utility/i18next';
import { grantRewardToQualifiedMembers } from 'utility/leveling/rewards';
import { MAX_LEVEL, MAX_LIST, MAX_MULTIPLIER, MAX_MULTIPLIERS } from 'utility/leveling/rules';
import { logFailure } from 'utility/response';
import { createSettingsPanel, type EntriesSetting, MESSAGE_CHANNEL_TYPES } from 'utility/settings';

type LevelingConfig = GuildLeveling & { rewards: GuildLevelingReward[]; multipliers: LevelingMultiplier[] };

/** What the bot needs in the level up channel. */
const LEVEL_UP_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];

/** Parse a multiplier like `1.5` or `1,5`, which has to be above 0 and at most 10. */
function parseMultiplier(input: string): number | null {
  if (!/^\d+([.,]\d+)?$/.test(input)) return null;
  const value = Number(input.replace(',', '.'));
  return value > 0 && value <= MAX_MULTIPLIER ? value : null;
}

/** Parse a level, a whole number from 1 to 1000. */
function parseLevel(input: string): number | null {
  if (!/^\d+$/.test(input)) return null;
  const value = Number(input);
  return value >= 1 && value <= MAX_LEVEL ? value : null;
}

/** A list of multipliers for channels or roles. */
function multiplierSetting(type: MultiplierTarget): EntriesSetting<LevelingConfig> {
  return {
    type: 'entries',
    key: `${type}Multipliers`,
    category: `${type}Multipliers`,
    target: type,
    channelTypes: MESSAGE_CHANNEL_TYPES,
    max: MAX_MULTIPLIERS,
    presets: [0.5, 1.5, 2, 3],
    defaultValue: 2,
    formatValue: (value, t) => t('leveling.settings.multiplier', { value: formatNumber(value, t) }),
    input: {
      label: (t) => t('leveling.settings.multipliers.input'),
      placeholder: () => '1.5',
      parse: parseMultiplier,
      invalid: (t) => t('leveling.settings.multipliers.invalid', { max: formatNumber(MAX_MULTIPLIER, t) }),
    },
    label: (t) => t(`leveling.settings.${type}Multipliers.label`),
    description: (t) => t(`leveling.settings.${type}Multipliers.description`),
    get: (config) => config.multipliers.filter((entry) => entry.type === type).map((entry) => ({ targetId: entry.targetId, value: entry.multiplier })),
    set: (guildId, targetId, value) => setLevelingMultiplier(guildId, targetId, type, value),
  };
}

const update = (guildId: string, query: Partial<Omit<GuildLeveling, 'guildId'>>) => updateGuildLevelingConfiguration(guildId, query);

export const levelingSettings = createSettingsPanel<LevelingConfig>({
  id: 'leveling',
  title: (t) => t('leveling.settings.title'),
  permissions: ['ManageGuild'],
  categories: [
    { id: 'general', label: (t: Translate) => t('leveling.settings.categories.general'), icon: 'settings' },
    { id: 'winners', label: (t: Translate) => t('leveling.settings.categories.winners'), icon: 'trophy' },
    { id: 'filters', label: (t: Translate) => t('leveling.settings.categories.filters'), icon: 'ban' },
    { id: 'rewards', label: (t: Translate) => t('leveling.settings.categories.rewards'), icon: 'gift' },
    { id: 'channelMultipliers', label: (t: Translate) => t('leveling.settings.categories.channelMultipliers'), icon: 'trending-up' },
    { id: 'roleMultipliers', label: (t: Translate) => t('leveling.settings.categories.roleMultipliers'), icon: 'trending-up' },
  ],
  // Leveling starts turned off, so there's always a configuration to show
  load: getOrCreateGuildLevelingConfiguration,
  notConfigured: (t) => t('leveling.disabled'),
  tips: (t) => t('leveling.tips', { returnObjects: true }),
  settings: [
    {
      type: 'boolean',
      key: 'enabled',
      category: 'general',
      defaultValue: false,
      label: (t) => t('leveling.settings.enabled.label'),
      description: (t) => t('leveling.settings.enabled.description'),
      get: (config) => config.enabled,
      set: (guildId, enabled) => (enabled ? enableGuildLeveling(guildId) : update(guildId, { enabled })),
    },
    {
      type: 'boolean',
      key: 'voiceXp',
      category: 'general',
      defaultValue: true,
      label: (t) => t('leveling.settings.voiceXp.label'),
      description: (t) => t('leveling.settings.voiceXp.description'),
      get: (config) => config.voiceXp,
      set: (guildId, voiceXp) => update(guildId, { voiceXp }),
    },
    {
      type: 'boolean',
      key: 'levelUpMessages',
      category: 'general',
      defaultValue: true,
      label: (t) => t('leveling.settings.levelUpMessages.label'),
      description: (t) => t('leveling.settings.levelUpMessages.description'),
      get: (config) => config.levelUpMessages,
      set: (guildId, levelUpMessages) => update(guildId, { levelUpMessages }),
    },
    {
      type: 'channel',
      key: 'channel',
      category: 'general',
      // Only matters while level ups are announced
      hidden: (config) => !config.levelUpMessages,
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
      botPermissions: LEVEL_UP_CHANNEL_PERMISSIONS,
      label: (t) => t('leveling.settings.channel.label'),
      description: (t) => t('leveling.settings.channel.description'),
      get: (config) => config.levelUpChannelId,
      set: (guildId, levelUpChannelId) => update(guildId, { levelUpChannelId }),
    },
    {
      type: 'boolean',
      key: 'publicLeaderboard',
      category: 'general',
      defaultValue: false,
      label: (t) => t('leveling.settings.publicLeaderboard.label'),
      description: (t) => t('leveling.settings.publicLeaderboard.description'),
      get: (config) => config.publicLeaderboard,
      set: (guildId, publicLeaderboard) => update(guildId, { publicLeaderboard }),
    },
    {
      type: 'channel',
      key: 'winnersChannel',
      category: 'winners',
      // Only matters while winners are announced
      hidden: (config) => !config.weeklyResetMessages && !config.monthlyResetMessages,
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
      botPermissions: LEVEL_UP_CHANNEL_PERMISSIONS,
      label: (t) => t('leveling.settings.winnersChannel.label'),
      description: (t) => t('leveling.settings.winnersChannel.description'),
      get: (config) => config.winnersChannelId,
      set: (guildId, winnersChannelId) => update(guildId, { winnersChannelId }),
    },
    {
      type: 'role',
      key: 'weeklyReward',
      category: 'winners',
      assignable: true,
      label: (t) => t('leveling.settings.weeklyReward.label'),
      description: (t) => t('leveling.settings.weeklyReward.description'),
      get: (config) => config.weeklyReward,
      set: (guildId, weeklyReward) => update(guildId, { weeklyReward }),
    },
    {
      type: 'boolean',
      key: 'weeklyResetMessages',
      category: 'winners',
      defaultValue: true,
      label: (t) => t('leveling.settings.weeklyResetMessages.label'),
      description: (t) => t('leveling.settings.weeklyResetMessages.description'),
      get: (config) => config.weeklyResetMessages,
      set: (guildId, weeklyResetMessages) => update(guildId, { weeklyResetMessages }),
    },
    {
      type: 'role',
      key: 'monthlyReward',
      category: 'winners',
      assignable: true,
      label: (t) => t('leveling.settings.monthlyReward.label'),
      description: (t) => t('leveling.settings.monthlyReward.description'),
      get: (config) => config.monthlyReward,
      set: (guildId, monthlyReward) => update(guildId, { monthlyReward }),
    },
    {
      type: 'boolean',
      key: 'monthlyResetMessages',
      category: 'winners',
      defaultValue: true,
      label: (t) => t('leveling.settings.monthlyResetMessages.label'),
      description: (t) => t('leveling.settings.monthlyResetMessages.description'),
      get: (config) => config.monthlyResetMessages,
      set: (guildId, monthlyResetMessages) => update(guildId, { monthlyResetMessages }),
    },
    {
      type: 'channels',
      key: 'ignoredChannels',
      category: 'filters',
      channelTypes: MESSAGE_CHANNEL_TYPES,
      max: MAX_LIST,
      label: (t) => t('leveling.settings.ignoredChannels.label'),
      description: (t) => t('leveling.settings.ignoredChannels.description'),
      get: (config) => config.ignoredChannels,
      set: (guildId, ignoredChannels) => update(guildId, { ignoredChannels }),
    },
    {
      type: 'channels',
      key: 'enabledChannels',
      category: 'filters',
      channelTypes: MESSAGE_CHANNEL_TYPES,
      max: MAX_LIST,
      label: (t) => t('leveling.settings.enabledChannels.label'),
      description: (t) => t('leveling.settings.enabledChannels.description'),
      get: (config) => config.enabledChannels,
      set: (guildId, enabledChannels) => update(guildId, { enabledChannels }),
    },
    {
      type: 'roles',
      key: 'ignoredRoles',
      category: 'filters',
      max: MAX_LIST,
      label: (t) => t('leveling.settings.ignoredRoles.label'),
      description: (t) => t('leveling.settings.ignoredRoles.description'),
      get: (config) => config.ignoredRoles,
      set: (guildId, ignoredRoles) => update(guildId, { ignoredRoles }),
    },
    {
      type: 'roles',
      key: 'enabledRoles',
      category: 'filters',
      max: MAX_LIST,
      label: (t) => t('leveling.settings.enabledRoles.label'),
      description: (t) => t('leveling.settings.enabledRoles.description'),
      get: (config) => config.enabledRoles,
      set: (guildId, enabledRoles) => update(guildId, { enabledRoles }),
    },
    {
      type: 'entries',
      key: 'rewards',
      category: 'rewards',
      target: 'role',
      assignable: true,
      max: MAX_LIST,
      formatValue: (value, t) => t('leveling.settings.rewards.level', { level: formatNumber(value, t) }),
      formatEntry: (target, value) => `${value}: ${target}`,
      input: {
        label: (t) => t('leveling.settings.rewards.input'),
        placeholder: () => '10',
        parse: parseLevel,
        invalid: (t) => t('leveling.settings.rewards.invalid', { max: formatNumber(MAX_LEVEL, t) }),
      },
      label: (t) => t('leveling.settings.rewards.label'),
      description: (t) => t('leveling.settings.rewards.description'),
      get: (config) => [...config.rewards].sort((a, b) => a.level - b.level).map((reward) => ({ targetId: reward.roleId, value: reward.level })),
      set: (guildId, roleId, level) => setLevelingReward(guildId, roleId, level),
      // Members who already reached the level get the role right away, instead of only at their next message
      onSaved: (guild, roleId, level) => {
        if (level !== null)
          void grantRewardToQualifiedMembers(guild, roleId, level).catch(logFailure(`Failed to give reward role ${roleId} in guild ${guild.id}`));
      },
    },
    multiplierSetting('channel'),
    multiplierSetting('role'),
  ],
});
