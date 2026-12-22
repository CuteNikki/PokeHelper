import { SnowflakeUtil, type Guild } from 'discord.js';

import type { Access } from 'api/access';
import { asBoolean, asFields } from 'api/content';
import { ApiError } from 'api/error';
import type { FeatureCardName, FeaturesAnswer } from 'api/types';
import { settle } from 'api/wait';

import { updateGuildBirthdayConfiguration } from 'database/birthday';
import { getCounting, updateCounting } from 'database/counting';
import { getFeatureStates, setFeatureSwitch } from 'database/features';
import { enableGuildLeveling, updateGuildLevelingConfiguration } from 'database/leveling';
import { updateGuildLogs } from 'database/logs';
import { updateGuildStarboard } from 'database/starboard';
import { getStatsChannels } from 'database/statsChannels';
import { updateGuildModmail } from 'database/modmail';
import { updateGuildSuggestions } from 'database/suggestions';
import { updateJoinRoles, updateWelcomeMessage } from 'database/welcome';

import { runCountingTask } from 'utility/counting/game';
import { countingChanges } from 'utility/counting/settings';
import { forgetLogConfig } from 'utility/logs/send';
import { setRoleMenusEnabled } from 'utility/roleMenu';
import { refreshStatsChannels } from 'utility/statsChannels';
import { setStickiesEnabled } from 'utility/sticky';
import { setTicketsEnabled } from 'utility/tickets/panel';
import { diffSettings, recordChange } from 'utility/history';

const setCountingEnabled = (guildId: string, enabled: boolean) =>
  runCountingTask(guildId, async () => {
    const counting = await getCounting(guildId);
    if (counting) await updateCounting(guildId, countingChanges(counting, { enabled }, SnowflakeUtil.generate().toString()));
  });

/** How each feature is turned on or off, the same way as by its settings in Discord. */
const SWITCHES: Record<Exclude<FeatureCardName, 'custom-messages'>, (guild: Guild, enabled: boolean) => Promise<unknown>> = {
  leveling: ({ id }, enabled) => (enabled ? enableGuildLeveling(id) : updateGuildLevelingConfiguration(id, { enabled })),
  counting: ({ id }, enabled) => setCountingEnabled(id, enabled),
  birthdays: ({ id }, enabled) => updateGuildBirthdayConfiguration(id, { enabled }),
  starboard: ({ id }, enabled) => updateGuildStarboard(id, { enabled }),
  suggestions: ({ id }, enabled) => updateGuildSuggestions(id, { enabled }),
  welcome: ({ id }, enabled) => Promise.all([updateWelcomeMessage(id, 'welcome', { enabled }), updateJoinRoles(id, { enabled })]),
  farewell: ({ id }, enabled) => updateWelcomeMessage(id, 'leave', { enabled }),
  logs: ({ id }, enabled) => updateGuildLogs(id, { enabled }).then(() => forgetLogConfig(id)),
  'role-menus': setRoleMenusEnabled,
  'temporary-voice': ({ id }, enabled) => setFeatureSwitch(id, 'tempVoiceEnabled', enabled),
  'sticky-messages': (guild, enabled) => setStickiesEnabled(guild.client, guild.id, enabled),
  giveaways: ({ id }, enabled) => setFeatureSwitch(id, 'giveawaysEnabled', enabled),
  tickets: setTicketsEnabled,
  modmail: ({ id }, enabled) => updateGuildModmail(id, { enabled }),
  tags: ({ id }, enabled) => setFeatureSwitch(id, 'tagsEnabled', enabled),
  // Turned back on, the numbers are brought up to date right away
  'stats-channels': async (guild, enabled) => {
    await setFeatureSwitch(guild.id, 'statsChannelsEnabled', enabled);
    if (enabled) await refreshStatsChannels(guild, await getStatsChannels(guild.id));
  },
  'social-alerts': ({ id }, enabled) => setFeatureSwitch(id, 'socialAlertsEnabled', enabled),
};

const isSwitchable = (name: string): name is keyof typeof SWITCHES => Object.hasOwn(SWITCHES, name);

/** Turn a feature on or off from the overview. One that isn't set up has nothing to turn on. */
export async function switchFeature({ guild }: Access, name: string, body: unknown): Promise<FeaturesAnswer> {
  if (!isSwitchable(name)) throw new ApiError('notFound');
  const enabled = asBoolean(asFields(body).enabled);
  const states = await getFeatureStates(guild.id);
  if (states[name].enabled === null) throw new ApiError('outdated');
  // Turning on what's on already isn't nothing: it would start the week of leveling over
  if (states[name].enabled === enabled) return states;
  await settle(SWITCHES[name](guild, enabled));
  recordChange({
    guildId: guild.id,
    // Named like its page, which is where the history shows it
    area: name,
    action: 'changed',
    fields: diffSettings(guild, { enabled: states[name].enabled }, { enabled }),
  });
  return getFeatureStates(guild.id);
}
