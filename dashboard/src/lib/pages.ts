import type { FeatureCardName, FeatureName } from 'bot/api';
import type { LucideIcon } from 'lucide-react';
import { AlarmClock, Cake, Gift, Handshake, MessageCircleQuestionMark, MessageSquarePlus, Moon, ShieldCheck, UserMinus, UserPlus } from 'lucide-react';

import { CATALOG_ENTRIES, CATALOG_GROUPS, type CatalogGroup } from '@/lib/catalog';
import type { GuideSlug } from '@/lib/docs';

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

/** The pages of each feature with settings, by its slug in the catalog. One gets a path once it has a page. */
const PAGES_BY_SLUG: Record<string, FeaturePage[]> = {
  counting: [{ feature: 'counting', path: 'counting', command: '/counting-config' }],
  leveling: [{ feature: 'leveling', path: 'leveling', command: '/leveling-config' }],
  birthdays: [{ feature: 'birthdays', path: 'birthdays', command: '/birthday-config' }],
  giveaways: [{ feature: 'giveaways', path: 'giveaways', command: '/giveaway' }],
  starboard: [{ feature: 'starboard', path: 'starboard', command: '/starboard-config' }],
  suggestions: [{ feature: 'suggestions', path: 'suggestions', command: '/suggestion-config' }],
  welcome: [
    { feature: 'welcome', card: { name: 'welcome', icon: UserPlus }, path: 'welcome', command: '/welcome-config' },
    { feature: 'welcome', card: { name: 'farewell', icon: UserMinus }, path: 'farewell', command: '/welcome-config' },
  ],
  'custom-messages': [{ feature: 'custom-messages', path: 'custom-messages', command: '/message-config' }],
  tags: [{ feature: 'tags', path: 'tags', command: '/tag-config' }],
  'role-menus': [{ feature: 'role-menus', path: 'role-menus', command: '/role-menu-config' }],
  'sticky-messages': [{ feature: 'sticky-messages', path: 'sticky-messages', command: '/sticky' }],
  'social-alerts': [{ feature: 'social-alerts', path: 'social-alerts', command: '/alert-config' }],
  tickets: [{ feature: 'tickets', path: 'tickets', command: '/ticket-config' }],
  modmail: [{ feature: 'modmail', path: 'modmail', command: '/modmail-config' }],
  logs: [{ feature: 'logs', path: 'logs', command: '/logs-config' }],
  'temporary-voice': [{ feature: 'temporary-voice', path: 'temporary-voice', command: '/voice-config' }],
  'stats-channels': [{ feature: 'stats-channels', path: 'stats-channels', command: '/stats-config' }],
};

/** Every feature with settings, in the catalog's groups and order, like everywhere else. Groups without one aren't listed. */
export const FEATURE_GROUPS: { label: CatalogGroup; pages: FeaturePage[] }[] = CATALOG_GROUPS.map((label) => ({
  label,
  pages: CATALOG_ENTRIES.filter((entry) => entry.group === label).flatMap(({ slug }) => PAGES_BY_SLUG[slug] ?? []),
})).filter(({ pages }) => pages.length > 0);

/** A server's pages that aren't a feature's settings but are in the catalog, which the sidebar lists in its place: their guide and path. */
export const OTHER_PAGES: Partial<Record<string, { slug: GuideSlug; path: string }>> = {
  moderation: { slug: 'moderation', path: 'cases' },
  'role-tools': { slug: 'role-tools', path: 'role-tools' },
  'bot-look': { slug: 'bot-look', path: 'bot-look' },
};

/** A link of the sidebar: a feature's settings, or another page of the catalog. */
export type SidebarPage = { page: FeaturePage } | { other: { slug: GuideSlug; path: string } };

/** The sidebar's groups: the features' pages and the other ones, in the catalog's order. */
export const SIDEBAR_GROUPS: { label: CatalogGroup; pages: SidebarPage[] }[] = CATALOG_GROUPS.map((label) => ({
  label,
  pages: CATALOG_ENTRIES.filter((entry) => entry.group === label).flatMap(({ slug }): SidebarPage[] => {
    const other = OTHER_PAGES[slug];
    return other ? [{ other }] : (PAGES_BY_SLUG[slug] ?? []).map((page) => ({ page }));
  }),
})).filter(({ pages }) => pages.length > 0);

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

/** The parts of an address that are the same on every server: the server itself, and the bot's commands. */
const SHARED_PARAMS = new Set(['serverId', 'commandId']);

/** The same page on another server, or the list it's in when it's about something only this server has, like a tag or a case. */
export function pathOnServer(address: string, params: Partial<Record<string, string | string[]>>, serverId: string) {
  const own = Object.entries(params).flatMap(([name, value]) => (SHARED_PARAMS.has(name) ? [] : value));
  const parts = address.split('/').slice(3);
  const first = parts.findIndex((part) => own.includes(part));
  return serverPath(serverId, (first === -1 ? parts : parts.slice(0, first)).join('/'));
}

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
/** Who can't use the bot, and which servers it doesn't stay on, now and before. */
export const ADMIN_BLACKLIST_PATH = `${ADMIN_PATH}/blacklist`;
export const blacklistPath = (entryId: string) => `${ADMIN_BLACKLIST_PATH}/${entryId}`;

/** The bug reports and feature requests people sent. */
export const ADMIN_FEEDBACK_PATH = `${ADMIN_PATH}/feedback`;
export const feedbackPath = (id: string) => `${ADMIN_FEEDBACK_PATH}/${id}`;
/** One they sent themselves. */
export const myFeedbackPath = (id: string) => mePath(`feedback/${id}`);

/** The pages of their own settings, after the overview. */
export const ME_PAGES = [
  { path: 'reminders', name: 'reminders', icon: AlarmClock },
  { path: 'birthday', name: 'birthday', icon: Cake },
  { path: 'friend-codes', name: 'friendCodes', icon: Handshake },
  { path: 'away', name: 'away', icon: Moon },
  { path: 'privacy', name: 'privacy', icon: ShieldCheck },
  { path: 'feedback', name: 'feedback', icon: MessageCircleQuestionMark },
] as const satisfies { path: string; name: string; icon: LucideIcon }[];
export type MePage = (typeof ME_PAGES)[number]['name'];
