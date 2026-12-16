import type { Access } from 'api/access';
import { blockedPostChannels, checkKnownChannels, checkKnownRoles, checkOpenChannel } from 'api/checks';
import { asBoolean, asFields, asOneOf, asSnowflake, asUniqueList, orNull } from 'api/content';
import { createSettingsPage } from 'api/page';
import type { LogsAnswer, LogSettings } from 'api/types';

import { getOrCreateGuildLogs, saveGuildLogs, type GuildLogs } from 'database/logs';

import { DiscordLimits } from 'utility/discordLimits';
import { CHANNEL_FIELDS, LOG_EVENTS, LOG_GROUPS, type LogGroup } from 'utility/logs/events';
import { forgetLogConfig, LOG_CHANNEL_PERMISSIONS } from 'utility/logs/send';

const EVENTS = LOG_GROUPS.flatMap((group) => [...LOG_EVENTS[group]]);
const asIds = asUniqueList(asSnowflake, DiscordLimits.selectOptions, (id) => id);
const asEvents = asUniqueList(asOneOf(EVENTS), EVENTS.length, (event) => event);
const asGroups = asUniqueList(asOneOf(LOG_GROUPS), LOG_GROUPS.length, (group) => group);

const forGroups = <T>(valueOf: (group: LogGroup) => T) => Object.fromEntries(LOG_GROUPS.map((group) => [group, valueOf(group)])) as Record<LogGroup, T>;

/** The settings as the page sends them, with everything in them checked except for whether the server's channels and roles fit. */
export function asLogSettings(value: unknown): LogSettings {
  const sent = asFields(value);
  const channels = asFields(sent.channels);
  const disabled = asEvents(sent.disabledEvents);
  const groupsOff = asGroups(sent.disabledGroups);
  return {
    enabled: asBoolean(sent.enabled),
    defaultChannelId: orNull(asSnowflake)(sent.defaultChannelId),
    channels: forGroups((group) => orNull(asSnowflake)(channels[group])),
    disabledGroups: LOG_GROUPS.filter((group) => groupsOff.includes(group)),
    disabledEvents: EVENTS.filter((event) => disabled.includes(event)),
    ignoredChannels: asIds(sent.ignoredChannels),
    ignoredRoles: asIds(sent.ignoredRoles),
  };
}

const settingsOf = (logs: GuildLogs): LogSettings => ({
  enabled: logs.enabled,
  defaultChannelId: logs.defaultChannelId,
  channels: forGroups((group) => logs[CHANNEL_FIELDS[group]]),
  disabledGroups: LOG_GROUPS.filter((group) => logs.disabledGroups.includes(group)),
  disabledEvents: EVENTS.filter((event) => logs.disabledEvents.includes(event)),
  ignoredChannels: logs.ignoredChannelIds,
  ignoredRoles: logs.ignoredRoleIds,
});

const page = createSettingsPage<GuildLogs, LogSettings>({
  load: getOrCreateGuildLogs,
  settingsOf,
  asSettings: asLogSettings,
  check({ guild }, settings, current) {
    checkOpenChannel(guild, settings.defaultChannelId, current.defaultChannelId, LOG_CHANNEL_PERMISSIONS);
    for (const group of LOG_GROUPS) checkOpenChannel(guild, settings.channels[group], current.channels[group], LOG_CHANNEL_PERMISSIONS);
    checkKnownChannels(guild, settings.ignoredChannels, current.ignoredChannels);
    checkKnownRoles(guild, settings.ignoredRoles, current.ignoredRoles);
  },
  async save(guildId, { channels, ignoredChannels, ignoredRoles, ...settings }, { updatedAt }) {
    const fields = Object.fromEntries(LOG_GROUPS.map((group) => [CHANNEL_FIELDS[group], channels[group]]));
    const isSaved = await saveGuildLogs(guildId, { ...settings, ...fields, ignoredChannelIds: ignoredChannels, ignoredRoleIds: ignoredRoles }, updatedAt);
    // They're read from a cache, which has to forget the old ones
    forgetLogConfig(guildId);
    return isSaved;
  },
});

const withServer = ({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): LogsAnswer => ({
  ...saved,
  limit: DiscordLimits.selectOptions,
  blockedChannels: blockedPostChannels(guild, LOG_CHANNEL_PERMISSIONS),
});

export const getLogSettings = async (access: Access) => withServer(access, await page.get(access));
export const saveLogSettings = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
