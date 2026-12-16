import type { LogEvent, LogGroup } from 'bot/api';

/** What can be logged, by group, in the order it's listed in. */
export const LOG_EVENTS = {
  messages: ['messageEdited', 'messageDeleted', 'messagesBulkDeleted'],
  members: ['memberJoined', 'memberLeft', 'memberNickname', 'memberRoles', 'memberProfile'],
  moderation: ['memberBanned', 'memberUnbanned', 'memberKicked', 'memberTimedOut'],
  server: ['channels', 'roles', 'server', 'emojis', 'threads', 'invites'],
  voice: ['voiceJoined', 'voiceLeft', 'voiceMoved'],
  giveaways: ['giveawayStarted', 'giveawayEnded', 'giveawayRerolled', 'giveawayCancelled', 'giveawayDeleted', 'giveawayRulesChanged'],
} satisfies Record<LogGroup, LogEvent[]>;

export const LOG_GROUPS = Object.keys(LOG_EVENTS) as LogGroup[];
export const eventsOf = (group: LogGroup): LogEvent[] => LOG_EVENTS[group];
