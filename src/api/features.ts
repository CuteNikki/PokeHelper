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
import { updateGuildSuggestions } from 'database/suggestions';
import { updateJoinRoles, updateWelcomeMessage } from 'database/welcome';

import { runCountingTask } from 'utility/counting/game';
import { countingChanges } from 'utility/counting/settings';
import { forgetLogConfig } from 'utility/logs/send';
import { setRoleMenusEnabled } from 'utility/roleMenu';
import { setStickiesEnabled } from 'utility/sticky';
import { setTicketsEnabled } from 'utility/tickets/panel';
import { diffSettings, recordChange } from 'utility/history';

const setCountingEnabled = (guildId: string, enabled: boolean) =>
  runCountingTask(guildId, async () => {
    const counting = await getCounting(guildId);
    if (counting) await updateCounting(guildId, countingChanges(counting, { enabled }, SnowflakeUtil.generate().toString()));
  });

/** How each feature is turned on or off, the same way as by its settings in Discord. */
const SWITCHES: Record<Exclude<FeatureCardName, 'messages'>, (guild: Guild, enabled: boolean) => Promise<unknown>> = {
  leveling: ({ id }, enabled) => (enabled ? enableGuildLeveling(id) : updateGuildLevelingConfiguration(id, { enabled })),
  counting: ({ id }, enabled) => setCountingEnabled(id, enabled),
  birthday: ({ id }, enabled) => updateGuildBirthdayConfiguration(id, { enabled }),
  starboard: ({ id }, enabled) => updateGuildStarboard(id, { enabled }),
  suggestions: ({ id }, enabled) => updateGuildSuggestions(id, { enabled }),
  welcome: ({ id }, enabled) => Promise.all([updateWelcomeMessage(id, 'welcome', { enabled }), updateJoinRoles(id, { enabled })]),
  farewell: ({ id }, enabled) => updateWelcomeMessage(id, 'leave', { enabled }),
  logs: ({ id }, enabled) => updateGuildLogs(id, { enabled }).then(() => forgetLogConfig(id)),
  'role-menu': setRoleMenusEnabled,
  'temp-voice': ({ id }, enabled) => setFeatureSwitch(id, 'tempVoiceEnabled', enabled),
  sticky: (guild, enabled) => setStickiesEnabled(guild.client, guild.id, enabled),
  giveaway: ({ id }, enabled) => setFeatureSwitch(id, 'giveawaysEnabled', enabled),
  tickets: setTicketsEnabled,
  tags: ({ id }, enabled) => setFeatureSwitch(id, 'tagsEnabled', enabled),
};

/** The dashboard's page of a feature whose name isn't its page's, for the server's history. */
const PAGES: Partial<Record<FeatureCardName, string>> = {
  birthday: 'birthdays',
  'role-menu': 'role-menus',
  'temp-voice': 'temporary-voice',
  sticky: 'sticky-messages',
  giveaway: 'giveaways',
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
    area: PAGES[name] ?? name,
    action: 'changed',
    fields: diffSettings(guild, { enabled: states[name].enabled }, { enabled }),
  });
  return getFeatureStates(guild.id);
}
