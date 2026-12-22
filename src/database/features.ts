import type { FeaturesAnswer, FeatureState } from 'api/types';

import { prisma } from 'database/index';

/** The switches for all role menus, voice channels, sticky messages, giveaways, tickets, tags, stats channels and social alerts of a server, and for everything about new members. */
export interface FeatureSwitches {
  roleMenusEnabled: boolean;
  tempVoiceEnabled: boolean;
  stickiesEnabled: boolean;
  giveawaysEnabled: boolean;
  ticketsEnabled: boolean;
  tagsEnabled: boolean;
  statsChannelsEnabled: boolean;
  socialAlertsEnabled: boolean;
}

/** Everything is on until a server turns it off, also for servers the bot doesn't know yet. */
const ALL_ON = {
  roleMenusEnabled: true,
  tempVoiceEnabled: true,
  stickiesEnabled: true,
  giveawaysEnabled: true,
  ticketsEnabled: true,
  tagsEnabled: true,
  statsChannelsEnabled: true,
  socialAlertsEnabled: true,
} as const satisfies FeatureSwitches;

/** Selects all of them. */
const SWITCHES = ALL_ON;

export async function getFeatureSwitches(guildId: string): Promise<FeatureSwitches> {
  return (await prisma.guild.findUnique({ where: { guildId }, select: SWITCHES })) ?? ALL_ON;
}

/** Turn a feature on or off for a server, adding the server to the database first if it isn't in it yet. */
export const setFeatureSwitch = async (guildId: string, key: keyof FeatureSwitches, enabled: boolean) =>
  prisma.guild.upsert({ where: { guildId }, update: { [key]: enabled }, create: { guildId, [key]: enabled } });

/** What of the bot a server has set up, with how many of the things it can have several of, like role menus. Null if it has nothing yet. */
const getFeatureOverview = (guildId: string) =>
  prisma.guild.findUnique({
    where: { guildId },
    select: {
      ...SWITCHES,
      reactionRoleMenus: { select: { enabled: true } },
      tempVoiceCreators: { select: { enabled: true } },
      ticketPanels: { select: { enabled: true } },
      socialAlerts: { select: { enabled: true } },
      leveling: { select: { enabled: true, publicLeaderboard: true } },
      counting: { select: { enabled: true, publicLeaderboard: true } },
      birthday: { select: { enabled: true, channelId: true, roleId: true } },
      starboard: { select: { enabled: true, channelId: true } },
      suggestionConfig: { select: { enabled: true, channelId: true } },
      modmail: { select: { enabled: true, channelId: true } },
      welcomeMessages: { select: { kind: true, enabled: true, channelId: true } },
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
          stickyMessages: true,
          giveaways: { where: { status: 'active' } },
          customMessages: true,
          tags: true,
          statsChannels: true,
        },
      },
    },
  });

/**
 * Whether each feature does something in a server: it's turned on and has what it needs, like a channel. And whether it's turned on, also
 * when all of its things are off by themselves, or null if there's nothing to turn on yet.
 */
export async function getFeatureStates(guildId: string): Promise<FeaturesAnswer> {
  const overview = await getFeatureOverview(guildId);
  const { leveling, counting, birthday, starboard, suggestionConfig: suggestions, modmail, joinRoles, logs, _count: counts } = overview ?? {};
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
  const givesJoinRoles = joinRoles && joinRoles.memberRoleIds.length + joinRoles.botRoleIds.length > 0;

  const single = (isEnabled: boolean | undefined, isSetUp: unknown): FeatureState => ({
    on: Boolean(isEnabled && isSetUp),
    count: null,
    enabled: isSetUp ? (isEnabled ?? false) : null,
  });
  const several = (isEnabled: boolean, things: { enabled: boolean }[] = []): FeatureState => {
    const count = things.filter(({ enabled }) => enabled).length;
    return { on: isEnabled && count > 0, count, enabled: things.length > 0 ? isEnabled : null };
  };
  const messageOf = (kind: 'welcome' | 'leave') => overview?.welcomeMessages.find((message) => message.kind === kind);
  const [welcome, farewell] = [messageOf('welcome'), messageOf('leave')];
  const stickies = counts?.stickyMessages ?? 0;
  const messages = counts?.customMessages ?? 0;
  return {
    leveling: { ...single(leveling?.enabled, true), hasLeaderboard: Boolean(leveling?.enabled && leveling.publicLeaderboard) },
    counting: { ...single(counting?.enabled, counting), hasLeaderboard: Boolean(counting?.enabled && counting.publicLeaderboard) },
    // Set up with a channel to announce them in, or a role to give for the day, which works without one
    birthdays: single(birthday?.enabled, birthday?.channelId ?? birthday?.roleId),
    starboard: single(starboard?.enabled, starboard?.channelId),
    suggestions: single(suggestions?.enabled, suggestions?.channelId),
    // The message and the join roles, as both are about who joins
    welcome: single(Boolean((welcome?.channelId && welcome.enabled) || (givesJoinRoles && joinRoles.enabled)), welcome?.channelId || givesJoinRoles),
    farewell: single(farewell?.enabled, farewell?.channelId),
    logs: single(logs?.enabled, hasLogChannel),
    'role-menus': several(switches.roleMenusEnabled, overview?.reactionRoleMenus),
    'temporary-voice': several(switches.tempVoiceEnabled, overview?.tempVoiceCreators),
    'sticky-messages': { on: switches.stickiesEnabled && stickies > 0, count: stickies, enabled: stickies > 0 ? switches.stickiesEnabled : null },
    tickets: several(switches.ticketsEnabled, overview?.ticketPanels),
    modmail: single(modmail?.enabled, modmail?.channelId),
    // Each is posted by itself, so there's nothing to turn off
    'custom-messages': { on: messages > 0, count: messages, enabled: null },
    // Can be used as soon as one is made, so it's on without any, like giveaways
    tags: { on: switches.tagsEnabled, count: counts?.tags ?? 0, enabled: switches.tagsEnabled },
    'stats-channels': {
      on: switches.statsChannelsEnabled && (counts?.statsChannels ?? 0) > 0,
      count: counts?.statsChannels ?? 0,
      enabled: (counts?.statsChannels ?? 0) > 0 ? switches.statsChannelsEnabled : null,
    },
    'social-alerts': several(switches.socialAlertsEnabled, overview?.socialAlerts),
    // Can be started any time, so it's on without a running one
    giveaways: { on: switches.giveawaysEnabled, count: counts?.giveaways ?? 0, enabled: switches.giveawaysEnabled },
  };
}
