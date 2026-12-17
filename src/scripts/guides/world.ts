import { ChannelType } from 'discord.js';

import type { ServerOptions } from '../preview/discord';

/**
 * The made-up server the video guides are recorded on: the previews' one, named after a town, with the channels and roles the guides
 * pick. In German, its channels have German names, as a German server would.
 */

export const GUIDE_IDS = {
  welcome: '1240000000000000210',
  rules: '1240000000000000211',
  announcements: '1240000000000000212',
  levelUps: '1240000000000000213',
  birthdays: '1240000000000000214',
  suggestions: '1240000000000000215',
  tickets: '1240000000000000216',
  joinToCreate: '1240000000000000217',
  moderatorRole: '1240000000000000110',
  regularRole: '1240000000000000111',
  pingRole: '1240000000000000112',
} as const;

/** The made-up hashes of the server's icon and banner, which server.ts draws and the recording shows. */
export const GUIDE_PICTURES = { icon: 'guide-icon', banner: 'guide-banner' } as const;

/** The usual channels' IDs from the previews, for their German names. */
const PREVIEW_CHANNELS = {
  general: '1240000000000000200',
  giveaways: '1240000000000000201',
  counting: '1240000000000000202',
  logs: '1240000000000000203',
  starboard: '1240000000000000204',
  voice: '1240000000000000205',
  textCategory: '1240000000000000300',
  staffCategory: '1240000000000000301',
  voiceCategory: '1240000000000000302',
};

const NAMES = {
  en: {
    server: 'Pallet Town',
    welcome: 'welcome',
    rules: 'rules',
    announcements: 'announcements',
    levelUps: 'level-ups',
    birthdays: 'birthdays',
    suggestions: 'suggestions',
    tickets: 'tickets',
    joinToCreate: 'Join to create',
    moderator: 'Moderator',
    regular: 'Regular',
    ping: 'Giveaway Pings',
    channels: {},
  },
  de: {
    server: 'Alabastia',
    welcome: 'willkommen',
    rules: 'regeln',
    announcements: 'ankündigungen',
    levelUps: 'level-ups',
    birthdays: 'geburtstage',
    suggestions: 'vorschläge',
    tickets: 'tickets',
    joinToCreate: 'Zum Erstellen beitreten',
    moderator: 'Moderator',
    regular: 'Stammgast',
    ping: 'Giveaway-Pings',
    channels: {
      [PREVIEW_CHANNELS.general]: 'allgemein',
      [PREVIEW_CHANNELS.giveaways]: 'giveaways',
      [PREVIEW_CHANNELS.counting]: 'zählen',
      [PREVIEW_CHANNELS.logs]: 'logs',
      [PREVIEW_CHANNELS.starboard]: 'bestenliste',
      [PREVIEW_CHANNELS.voice]: 'Allgemein',
      [PREVIEW_CHANNELS.textCategory]: 'Textkanäle',
      [PREVIEW_CHANNELS.staffCategory]: 'Team',
      [PREVIEW_CHANNELS.voiceCategory]: 'Sprachkanäle',
    },
  },
};

export type GuideLanguage = keyof typeof NAMES;
export type GuideName = Exclude<keyof (typeof NAMES)['en'], 'channels'>;

/** A channel's, role's or the server's name on the made-up server in a language. */
export const nameIn = (language: GuideLanguage, name: GuideName) => NAMES[language][name];

/** One of the previews' usual channels' names in a language, like general. */
export const previewChannelIn = (language: GuideLanguage, channel: keyof typeof PREVIEW_CHANNELS, english: string) =>
  (NAMES[language].channels as Record<string, string>)[PREVIEW_CHANNELS[channel]] ?? english;
export const GUIDE_LANGUAGES = Object.keys(NAMES) as GuideLanguage[];

export function guideServer(language: GuideLanguage, users: ServerOptions['users']): ServerOptions {
  const names = NAMES[language];
  return {
    name: names.server,
    users,
    roles: [
      { id: GUIDE_IDS.regularRole, name: names.regular, color: 0x2ecc71 },
      { id: GUIDE_IDS.pingRole, name: names.ping, color: 0xf1c40f },
      { id: GUIDE_IDS.moderatorRole, name: names.moderator, color: 0x3498db },
    ],
    channels: [
      { id: GUIDE_IDS.welcome, name: names.welcome, type: ChannelType.GuildText, parent: PREVIEW_CHANNELS.textCategory },
      { id: GUIDE_IDS.rules, name: names.rules, type: ChannelType.GuildText, parent: PREVIEW_CHANNELS.textCategory },
      { id: GUIDE_IDS.announcements, name: names.announcements, type: ChannelType.GuildAnnouncement, parent: PREVIEW_CHANNELS.textCategory },
      { id: GUIDE_IDS.levelUps, name: names.levelUps, type: ChannelType.GuildText, parent: PREVIEW_CHANNELS.textCategory },
      { id: GUIDE_IDS.birthdays, name: names.birthdays, type: ChannelType.GuildText, parent: PREVIEW_CHANNELS.textCategory },
      { id: GUIDE_IDS.suggestions, name: names.suggestions, type: ChannelType.GuildText, parent: PREVIEW_CHANNELS.textCategory },
      { id: GUIDE_IDS.tickets, name: names.tickets, type: ChannelType.GuildText, parent: PREVIEW_CHANNELS.staffCategory },
      { id: GUIDE_IDS.joinToCreate, name: names.joinToCreate, type: ChannelType.GuildVoice, parent: PREVIEW_CHANNELS.voiceCategory },
    ],
    channelNames: names.channels,
    ...GUIDE_PICTURES,
  };
}
