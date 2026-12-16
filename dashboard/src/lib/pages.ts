import type { FeatureCardName, FeatureName } from 'bot/api';
import type { LucideIcon } from 'lucide-react';
import { UserMinus, UserPlus } from 'lucide-react';
import type { Messages } from 'next-intl';

/** A feature's settings. Its name and icon are the ones of its guide, unless it's a part of a feature with a card of its own. */
export interface FeaturePage {
  feature: FeatureName;
  /** A part of the feature with a card and a page of its own, and its own name and icon. */
  card?: { name: Extract<FeatureCardName, 'welcome' | 'farewell'>; icon: LucideIcon };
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
      { feature: 'welcome', card: { name: 'welcome', icon: UserPlus }, path: 'welcome', command: '/welcome-config' },
      { feature: 'welcome', card: { name: 'farewell', icon: UserMinus }, path: 'farewell', command: '/welcome-config' },
      { feature: 'messages', path: 'custom-messages', command: '/message-config' },
      { feature: 'role-menu', path: 'role-menus', command: '/role-menu-config' },
      { feature: 'sticky', path: 'sticky-messages', command: '/sticky' },
    ],
  },
  {
    label: 'community',
    pages: [
      { feature: 'leveling', path: 'leveling', command: '/leveling-config' },
      { feature: 'birthday', path: 'birthdays', command: '/birthday-config' },
      { feature: 'giveaway', path: 'giveaways', command: '/giveaway' },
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

/** Which card of the overview a page has: its own, or its feature's. */
export const cardOf = (page: FeaturePage): FeatureCardName => page.card?.name ?? page.feature;

export const serverPath = (serverId: string, path?: string) => `/dashboard/${serverId}${path ? `/${path}` : ''}`;
