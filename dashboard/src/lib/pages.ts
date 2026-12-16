import type { FeatureName } from 'bot/api';
import type { Messages } from 'next-intl';

/** A feature's settings. Its name and icon are the ones of its guide. */
export interface FeaturePage {
  feature: FeatureName;
  /** The page under the server's, or none while it's only set up in Discord. */
  path?: string;
  /** The command that sets it up in Discord. */
  command: string;
}

/** Every feature with settings, in the order they're listed in. One gets a path once it has a page. */
export const FEATURE_GROUPS: { label: keyof Messages['dashboard']['groups']; pages: FeaturePage[] }[] = [
  {
    label: 'messages',
    pages: [
      { feature: 'welcome', path: 'welcome', command: '/welcome-config' },
      { feature: 'messages', path: 'custom-messages', command: '/message-config' },
      { feature: 'role-menu', path: 'role-menus', command: '/role-menu-config' },
      { feature: 'sticky', command: '/sticky' },
    ],
  },
  {
    label: 'community',
    pages: [
      { feature: 'leveling', path: 'leveling', command: '/leveling-config' },
      { feature: 'birthday', path: 'birthdays', command: '/birthday-config' },
      { feature: 'giveaway', command: '/giveaway' },
      { feature: 'starboard', path: 'starboard', command: '/starboard-config' },
      { feature: 'suggestions', path: 'suggestions', command: '/suggestion-config' },
      { feature: 'counting', path: 'counting', command: '/counting-config' },
    ],
  },
  {
    label: 'server',
    pages: [
      { feature: 'tickets', path: 'tickets', command: '/ticket-config' },
      { feature: 'temp-voice', path: 'temporary-voice', command: '/voice-config' },
      { feature: 'logs', path: 'logs', command: '/logs-config' },
    ],
  },
];

export const serverPath = (serverId: string, path?: string) => `/dashboard/${serverId}${path ? `/${path}` : ''}`;
