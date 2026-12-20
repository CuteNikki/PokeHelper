import type { FeatureCardName, FeatureName } from 'bot/api';
import type { LucideIcon } from 'lucide-react';
import { AlarmClock, Cake, Gift, Handshake, MessageSquarePlus, Moon, ShieldCheck, UserMinus, UserPlus } from 'lucide-react';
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

/** Pages that go with a feature's page without being one, listed right after it, like tags after custom messages. */
export const PAGES_AFTER: Partial<Record<string, { path: string; guide: 'tags' }[]>> = {
  'custom-messages': [{ path: 'tags', guide: 'tags' }],
};

/** What's set up most often, a click away on the overview, by the page it's set up on, whose dialog for a new one opens. */
export const QUICK_ACTIONS = [
  { key: 'giveaway', icon: Gift, path: 'giveaways' },
  { key: 'message', icon: MessageSquarePlus, path: 'custom-messages' },
] as const;

/** Which card of the overview a page has: its own, or its feature's. */
export const cardOf = (page: FeaturePage): FeatureCardName => page.card?.name ?? page.feature;

/** The address's search that opens a page's dialog for something new right away, which the overview's quick actions link with. */
export const NEW_SEARCH = 'new';

export const serverPath = (serverId: string, path?: string) => `/dashboard/${serverId}${path ? `/${path}` : ''}`;

/** The feature whose settings are at an address of the dashboard, like `/dashboard/123/leveling`. */
export function featureAt(address: string) {
  const [, dashboard, , path] = address.split('/');
  return dashboard === 'dashboard' && path ? FEATURE_GROUPS.flatMap(({ pages }) => pages).find((page) => page.path === path) : undefined;
}

/** Their own settings, which aren't tied to a server. */
export const ME_PATH = '/dashboard/me';
export const mePath = (path?: string) => `${ME_PATH}${path ? `/${path}` : ''}`;

/** Every server the bot is on, which only its developers see. */
export const ADMIN_PATH = '/dashboard/admin';
export const adminPath = (serverId?: string) => `${ADMIN_PATH}${serverId ? `/${serverId}` : ''}`;
/** How much the bot was used on every server together. */
export const ADMIN_USAGE_PATH = `${ADMIN_PATH}/usage`;

/** The pages of their own settings, after the overview. */
export const ME_PAGES = [
  { path: 'reminders', name: 'reminders', icon: AlarmClock },
  { path: 'birthday', name: 'birthday', icon: Cake },
  { path: 'friend-codes', name: 'friendCodes', icon: Handshake },
  { path: 'away', name: 'away', icon: Moon },
  { path: 'privacy', name: 'privacy', icon: ShieldCheck },
] as const satisfies { path: string; name: string; icon: LucideIcon }[];
export type MePage = (typeof ME_PAGES)[number]['name'];
