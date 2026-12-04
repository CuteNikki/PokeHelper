import { ChannelType } from 'discord.js';

import { getOrCreateGuildSuggestions, updateGuildSuggestions, type GuildSuggestions } from 'database/suggestions';

import { formatPermissions } from 'utility/discord';
import { createSettingsPanel, missingBotPermissions } from 'utility/settings';
import { suggestionChannelPermissions } from 'utility/suggestions/message';

/** The most staff roles, plenty for a team and well within a select. */
const MAX_STAFF_ROLES = 10;

export const suggestionSettings = createSettingsPanel<GuildSuggestions>({
  id: 'suggestions',
  title: (t) => t('suggestions.settings.title'),
  permissions: ['ManageGuild'],
  // Made without a channel, so there's always something to show and nothing can be suggested until one is picked
  load: getOrCreateGuildSuggestions,
  notConfigured: (t) => t('suggestions.settings.title'),
  header(config, context, t) {
    if (!config.channelId) return t('suggestions.settings.noChannel');
    // The channel select only checks what posting needs, as threads can be turned on and off after
    const missing = context.guild ? missingBotPermissions(context.guild, config.channelId, suggestionChannelPermissions(config.threads)) : [];
    return missing.length ? t('settings.channel.botPermissions', { permissions: formatPermissions(missing, t) }) : null;
  },
  tips: (t) => t('suggestions.tips', { returnObjects: true }),
  settings: [
    {
      type: 'boolean',
      key: 'enabled',
      defaultValue: true,
      label: (t) => t('suggestions.settings.enabled.label'),
      description: (t) => t('suggestions.settings.enabled.description'),
      get: (config) => config.enabled,
      set: (guildId, enabled) => updateGuildSuggestions(guildId, { enabled }),
    },
    {
      type: 'channel',
      key: 'channel',
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
      // Threads need more, which the header asks for while they're on
      botPermissions: suggestionChannelPermissions(false),
      label: (t) => t('suggestions.settings.channel.label'),
      description: (t) => t('suggestions.settings.channel.description'),
      get: (config) => config.channelId,
      set: (guildId, channelId) => updateGuildSuggestions(guildId, { channelId }),
    },
    {
      type: 'boolean',
      key: 'threads',
      defaultValue: true,
      label: (t) => t('suggestions.settings.threads.label'),
      description: (t) => t('suggestions.settings.threads.description'),
      get: (config) => config.threads,
      set: (guildId, threads) => updateGuildSuggestions(guildId, { threads }),
    },
    {
      type: 'boolean',
      key: 'anonymous',
      defaultValue: false,
      label: (t) => t('suggestions.settings.anonymous.label'),
      description: (t) => t('suggestions.settings.anonymous.description'),
      get: (config) => config.anonymous,
      set: (guildId, anonymous) => updateGuildSuggestions(guildId, { anonymous }),
    },
    {
      type: 'boolean',
      key: 'dmAuthor',
      defaultValue: true,
      label: (t) => t('suggestions.settings.dmAuthor.label'),
      description: (t) => t('suggestions.settings.dmAuthor.description'),
      get: (config) => config.dmAuthor,
      set: (guildId, dmAuthor) => updateGuildSuggestions(guildId, { dmAuthor }),
    },
    {
      type: 'roles',
      key: 'staffRoles',
      max: MAX_STAFF_ROLES,
      label: (t) => t('suggestions.settings.staffRoles.label'),
      description: (t) => t('suggestions.settings.staffRoles.description'),
      get: (config) => config.staffRoleIds,
      set: (guildId, staffRoleIds) => updateGuildSuggestions(guildId, { staffRoleIds }),
    },
  ],
});
