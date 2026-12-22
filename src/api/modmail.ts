import { ChannelType } from 'discord.js';

import type { Access } from 'api/access';
import { blockedChannels, blockedPostChannels, checkChannelFor, checkKnownRoles } from 'api/checks';
import { asBoolean, asFields, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import type { ModmailAnswer, ModmailSettings } from 'api/types';

import { getOrCreateGuildModmail, type GuildModmail, saveGuildModmail } from 'database/modmail';

import { MAX_PING_ROLES } from 'settings/modmail';
import { AUTO_CLOSE_HOURS } from 'settings/tickets';

import { guildTranslate } from 'utility/i18next';
import { isSeenByEveryone, MODMAIL_PERMISSIONS } from 'utility/modmail/access';
import { MAX_GREETING_LENGTH } from 'utility/modmail/view';
import { POST_CHANNEL_TYPES } from 'utility/settings';
import { TICKET_LOG_PERMISSIONS } from 'utility/tickets/access';

const asRoles = asUniqueList(asSnowflake, MAX_PING_ROLES, (id) => id);

function asCloseHours(value: unknown): number {
  if (typeof value !== 'number' || !AUTO_CLOSE_HOURS.includes(value)) throw new ApiError('invalid');
  return value;
}

/** The settings as the page sends them, with everything in them checked except for whether the server's channels and roles fit. */
export function asModmailSettings(value: unknown): ModmailSettings {
  const sent = asFields(value);
  return {
    enabled: asBoolean(sent.enabled),
    channelId: orNull(asSnowflake)(sent.channelId),
    showNames: asBoolean(sent.showNames),
    pingRoles: asRoles(sent.pingRoles),
    // Left empty, it's the default
    greeting: orNull(asText(MAX_GREETING_LENGTH))(sent.greeting)?.trim() || null,
    logChannelId: orNull(asSnowflake)(sent.logChannelId),
    autoCloseHours: orNull(asCloseHours)(sent.autoCloseHours),
    rating: asBoolean(sent.rating),
  };
}

const page = createSettingsPage<GuildModmail, ModmailSettings>({
  load: getOrCreateGuildModmail,
  settingsOf: ({ enabled, channelId, showNames, pingRoleIds, greeting, logChannelId, autoCloseHours, rating }) => ({
    enabled,
    channelId,
    showNames,
    pingRoles: pingRoleIds,
    greeting,
    logChannelId,
    autoCloseHours,
    rating,
  }),
  asSettings: asModmailSettings,
  check({ guild }, settings, current) {
    checkChannelFor(guild, settings.channelId, current.channelId, [ChannelType.GuildText], MODMAIL_PERMISSIONS);
    checkChannelFor(guild, settings.logChannelId, current.logChannelId, POST_CHANNEL_TYPES, TICKET_LOG_PERMISSIONS);
    for (const key of ['channelId', 'logChannelId'] as const) {
      const channelId = settings[key];
      if (channelId !== null && channelId !== current[key] && isSeenByEveryone(guild, channelId)) throw new ApiError('channel');
    }
    checkKnownRoles(guild, settings.pingRoles, current.pingRoles);
  },
  save: (guildId, { pingRoles, ...settings }, { updatedAt }) => saveGuildModmail(guildId, { ...settings, pingRoleIds: pingRoles }, updatedAt),
});

const withServer = ({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): ModmailAnswer => ({
  ...saved,
  limits: { pingRoles: MAX_PING_ROLES, greeting: MAX_GREETING_LENGTH, closeHours: AUTO_CLOSE_HOURS },
  defaultGreeting: guildTranslate(guild)('modmail.greeting.default'),
  publicChannels: guild.channels.cache.filter(({ id, type }) => POST_CHANNEL_TYPES.includes(type) && isSeenByEveryone(guild, id)).map(({ id }) => id),
  blockedChannels: blockedChannels(guild, [ChannelType.GuildText], MODMAIL_PERMISSIONS),
  blockedLogChannels: blockedPostChannels(guild, TICKET_LOG_PERMISSIONS),
});

export const getModmailSettings = async (access: Access) => withServer(access, await page.get(access));
export const saveModmailSettings = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
