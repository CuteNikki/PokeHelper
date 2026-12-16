import type { Access } from 'api/access';
import { blockedPostChannels, checkKnownRoles, checkOpenChannel } from 'api/checks';
import { asBoolean, asFields, asSnowflake, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import type { SuggestionsAnswer, SuggestionSettings } from 'api/types';

import { getOrCreateGuildSuggestions, saveGuildSuggestions, type GuildSuggestions } from 'database/suggestions';

import { MAX_STAFF_ROLES } from 'settings/suggestions';

import { SUGGESTION_LIMIT_HOURS, SUGGESTION_LIMITS, suggestionChannelPermissions } from 'utility/suggestions/message';

const asIds = asUniqueList(asSnowflake, MAX_STAFF_ROLES, (id) => id);

const asNumberOf =
  (options: readonly number[]) =>
  (value: unknown): number => {
    if (typeof value !== 'number' || !options.includes(value)) throw new ApiError('invalid');
    return value;
  };

/** The settings as the page sends them, with everything in them checked except for whether the server's channels and roles fit. */
export function asSuggestionSettings(value: unknown): SuggestionSettings {
  const sent = asFields(value);
  return {
    enabled: asBoolean(sent.enabled),
    channelId: orNull(asSnowflake)(sent.channelId),
    threads: asBoolean(sent.threads),
    anonymous: asBoolean(sent.anonymous),
    dmAuthor: asBoolean(sent.dmAuthor),
    staffRoles: asIds(sent.staffRoles),
    limitCount: orNull(asNumberOf(SUGGESTION_LIMITS))(sent.limitCount),
    limitHours: asNumberOf(SUGGESTION_LIMIT_HOURS)(sent.limitHours),
  };
}

const page = createSettingsPage<GuildSuggestions, SuggestionSettings>({
  load: getOrCreateGuildSuggestions,
  settingsOf: ({ enabled, channelId, threads, anonymous, dmAuthor, staffRoleIds, limitCount, limitHours }) => ({
    enabled,
    channelId,
    threads,
    anonymous,
    dmAuthor,
    staffRoles: staffRoleIds,
    limitCount,
    limitHours,
  }),
  asSettings: asSuggestionSettings,
  check({ guild }, settings, current) {
    // Threads need more, which the page warns about, as they can be turned on and off after
    checkOpenChannel(guild, settings.channelId, current.channelId, suggestionChannelPermissions(false));
    checkKnownRoles(guild, settings.staffRoles, current.staffRoles);
  },
  save: (guildId, { staffRoles, ...settings }, { updatedAt }) => saveGuildSuggestions(guildId, { ...settings, staffRoleIds: staffRoles }, updatedAt),
});

const withServer = ({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): SuggestionsAnswer => ({
  ...saved,
  limits: { staffRoles: MAX_STAFF_ROLES, counts: SUGGESTION_LIMITS, hours: SUGGESTION_LIMIT_HOURS },
  blockedChannels: blockedPostChannels(guild, suggestionChannelPermissions(false)),
  noThreadChannels: blockedPostChannels(guild, suggestionChannelPermissions(true)),
});

export const getSuggestionSettings = async (access: Access) => withServer(access, await page.get(access));
export const saveSuggestionSettings = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
