import { ChannelType } from 'discord.js';

import { getOrCreateGuildModmail, type GuildModmail, updateGuildModmail } from 'database/modmail';

import { AUTO_CLOSE_HOURS } from 'settings/tickets';

import { formatPermissions } from 'utility/discord';
import { formatDuration, HOUR } from 'utility/duration';
import type { Translate } from 'utility/i18next';
import { isSeenByEveryone, MODMAIL_PERMISSIONS, modmailProblem } from 'utility/modmail/access';
import { MAX_GREETING_LENGTH } from 'utility/modmail/view';
import { createSettingsPanel, missingBotPermissions } from 'utility/settings';
import { TICKET_LOG_PERMISSIONS } from 'utility/tickets/access';

/** The most roles pinged for a new conversation. */
export const MAX_PING_ROLES = 5;
/** The value of the closing setting for never. */
const NEVER = 'never';

export const modmailSettings = createSettingsPanel<GuildModmail>({
  id: 'modmail',
  title: (t) => t('modmail.settings.title'),
  permissions: ['ManageGuild'],
  // Made without a channel, so there's always something to show and nobody can write until one is picked
  load: getOrCreateGuildModmail,
  notConfigured: (t) => t('modmail.settings.title'),
  header(config, { guild }, t) {
    const problem = guild && modmailProblem(guild, { ...config, enabled: true });
    if (!problem || problem === 'off') return null;
    if (problem === 'permissions' && config.channelId) {
      return t('settings.channel.botPermissions', { permissions: formatPermissions(missingBotPermissions(guild, config.channelId, MODMAIL_PERMISSIONS), t) });
    }
    return t(problem === 'seenByEveryone' ? 'modmail.settings.seenByEveryone' : 'modmail.settings.noChannel');
  },
  tips: (t) => t('modmail.tips', { returnObjects: true }),
  settings: [
    {
      type: 'boolean',
      key: 'enabled',
      defaultValue: true,
      label: (t) => t('modmail.settings.enabled.label'),
      description: (t) => t('modmail.settings.enabled.description'),
      get: (config) => config.enabled,
      set: (guildId, enabled) => updateGuildModmail(guildId, { enabled }),
    },
    {
      type: 'channel',
      key: 'channel',
      channelTypes: [ChannelType.GuildText],
      botPermissions: MODMAIL_PERMISSIONS,
      label: (t) => t('modmail.settings.channel.label'),
      description: (t) => t('modmail.settings.channel.description'),
      refusal: (channelId, t, guild) => Promise.resolve(isSeenByEveryone(guild, channelId) ? t('modmail.settings.channel.refused') : null),
      get: (config) => config.channelId,
      set: (guildId, channelId) => updateGuildModmail(guildId, { channelId }),
    },
    {
      type: 'roles',
      key: 'pingRoles',
      max: MAX_PING_ROLES,
      label: (t) => t('modmail.settings.pingRoles.label'),
      description: (t) => t('modmail.settings.pingRoles.description'),
      get: (config) => config.pingRoleIds,
      set: (guildId, pingRoleIds) => updateGuildModmail(guildId, { pingRoleIds }),
    },
    {
      type: 'boolean',
      key: 'showNames',
      defaultValue: true,
      label: (t) => t('modmail.settings.showNames.label'),
      description: (t) => t('modmail.settings.showNames.description'),
      get: (config) => config.showNames,
      set: (guildId, showNames) => updateGuildModmail(guildId, { showNames }),
    },
    {
      type: 'text',
      key: 'greeting',
      maxLength: MAX_GREETING_LENGTH,
      paragraph: true,
      label: (t) => t('modmail.settings.greeting.label'),
      description: (t) => t('modmail.settings.greeting.description'),
      defaultText: (t) => t('modmail.greeting.default'),
      get: (config) => config.greeting,
      set: (guildId, greeting) => updateGuildModmail(guildId, { greeting }),
    },
    {
      type: 'channel',
      key: 'logChannel',
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
      botPermissions: TICKET_LOG_PERMISSIONS,
      label: (t) => t('modmail.settings.logChannel.label'),
      description: (t) => t('modmail.settings.logChannel.description'),
      refusal: (channelId, t, guild) => Promise.resolve(isSeenByEveryone(guild, channelId) ? t('modmail.settings.channel.refused') : null),
      get: (config) => config.logChannelId,
      set: (guildId, logChannelId) => updateGuildModmail(guildId, { logChannelId }),
    },
    {
      type: 'choice',
      key: 'autoClose',
      defaultValue: NEVER,
      options: [
        { value: NEVER, label: (t) => t('modmail.settings.autoClose.never') },
        ...AUTO_CLOSE_HOURS.map((hours) => ({ value: String(hours), label: (t: Translate) => formatDuration(hours * HOUR, t) })),
      ],
      label: (t) => t('modmail.settings.autoClose.label'),
      description: (t) => t('modmail.settings.autoClose.description'),
      get: (config) => (config.autoCloseHours === null ? NEVER : String(config.autoCloseHours)),
      set: (guildId, value) => updateGuildModmail(guildId, { autoCloseHours: value === NEVER ? null : Number(value) }),
    },
    {
      type: 'boolean',
      key: 'rating',
      defaultValue: false,
      label: (t) => t('modmail.settings.rating.label'),
      description: (t) => t('modmail.settings.rating.description'),
      get: (config) => config.rating,
      set: (guildId, rating) => updateGuildModmail(guildId, { rating }),
    },
  ],
});
