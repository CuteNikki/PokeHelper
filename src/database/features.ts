import type { FeatureName, FeatureState } from 'api/types';

import { prisma } from 'database/index';

/** The switches for all role menus, all voice channels, all sticky messages, all giveaways and all tickets of a server at once. */
export interface FeatureSwitches {
  roleMenusEnabled: boolean;
  tempVoiceEnabled: boolean;
  stickiesEnabled: boolean;
  giveawaysEnabled: boolean;
  ticketsEnabled: boolean;
}

/** Everything is on until a server turns it off, also for servers the bot doesn't know yet. */
const ALL_ON: FeatureSwitches = { roleMenusEnabled: true, tempVoiceEnabled: true, stickiesEnabled: true, giveawaysEnabled: true, ticketsEnabled: true };

export async function getFeatureSwitches(guildId: string): Promise<FeatureSwitches> {
  const guild = await prisma.guild.findUnique({
    where: { guildId },
    select: { roleMenusEnabled: true, tempVoiceEnabled: true, stickiesEnabled: true, giveawaysEnabled: true, ticketsEnabled: true },
  });
  return guild ?? ALL_ON;
}

/** Turn a feature on or off for a server, adding the server to the database first if it isn't in it yet. */
export const setFeatureSwitch = async (guildId: string, key: keyof FeatureSwitches, enabled: boolean) =>
  prisma.guild.upsert({ where: { guildId }, update: { [key]: enabled }, create: { guildId, [key]: enabled } });

/** What of the bot a server has set up, with how many of the things it can have several of, like role menus. Null if it has nothing yet. */
const getFeatureOverview = (guildId: string) =>
  prisma.guild.findUnique({
    where: { guildId },
    select: {
      roleMenusEnabled: true,
      tempVoiceEnabled: true,
      stickiesEnabled: true,
      giveawaysEnabled: true,
      ticketsEnabled: true,
      leveling: { select: { enabled: true } },
      counting: { select: { enabled: true } },
      birthday: { select: { enabled: true, channelId: true } },
      starboard: { select: { enabled: true, channelId: true } },
      suggestionConfig: { select: { enabled: true, channelId: true } },
      joinRoles: { select: { enabled: true, memberRoleIds: true, botRoleIds: true } },
      logs: {
        select: {
          enabled: true,
          defaultChannelId: true,
          messagesChannelId: true,
          membersChannelId: true,
          moderationChannelId: true,
          serverChannelId: true,
          voiceChannelId: true,
          giveawaysChannelId: true,
        },
      },
      _count: {
        select: {
          reactionRoleMenus: { where: { enabled: true } },
          tempVoiceCreators: { where: { enabled: true } },
          stickyMessages: true,
          welcomeMessages: { where: { enabled: true, channelId: { not: null } } },
          giveaways: { where: { status: 'active' } },
          ticketPanels: { where: { enabled: true } },
          customMessages: true,
        },
      },
    },
  });

/** Whether each feature does something in a server: it's turned on and has what it needs, like a channel. */
export async function getFeatureStates(guildId: string): Promise<Record<FeatureName, FeatureState>> {
  const overview = await getFeatureOverview(guildId);
  const { leveling, counting, birthday, starboard, suggestionConfig: suggestions, joinRoles, logs, _count: counts } = overview ?? {};
  // Without a row, the switches are on, as they are until a server turns them off, and nothing else is set up
  const switches = overview ?? ALL_ON;
  const hasLogChannel =
    logs &&
    [
      logs.defaultChannelId,
      logs.messagesChannelId,
      logs.membersChannelId,
      logs.moderationChannelId,
      logs.serverChannelId,
      logs.voiceChannelId,
      logs.giveawaysChannelId,
    ].some(Boolean);
  const givesJoinRoles = joinRoles?.enabled && joinRoles.memberRoleIds.length + joinRoles.botRoleIds.length > 0;

  const single = (on: unknown): FeatureState => ({ on: Boolean(on), count: null });
  const several = (isOn: boolean, count = 0): FeatureState => ({ on: isOn && count > 0, count });
  return {
    leveling: single(leveling?.enabled),
    counting: single(counting?.enabled),
    birthday: single(birthday?.enabled && birthday.channelId),
    starboard: single(starboard?.enabled && starboard.channelId),
    suggestions: single(suggestions?.enabled && suggestions.channelId),
    welcome: single(counts?.welcomeMessages || givesJoinRoles),
    logs: single(logs?.enabled && hasLogChannel),
    'role-menu': several(switches.roleMenusEnabled, counts?.reactionRoleMenus),
    'temp-voice': several(switches.tempVoiceEnabled, counts?.tempVoiceCreators),
    sticky: several(switches.stickiesEnabled, counts?.stickyMessages),
    tickets: several(switches.ticketsEnabled, counts?.ticketPanels),
    messages: several(true, counts?.customMessages),
    // Can be started any time, so it's on without a running one
    giveaway: { on: switches.giveawaysEnabled, count: counts?.giveaways ?? 0 },
  };
}
