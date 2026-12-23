import type { Messages } from 'next-intl';
import type { FeatureName } from 'bot/api';

import { CATALOG_ENTRIES, CATALOG_GROUPS } from '@/lib/catalog';
import { featureAt } from '@/lib/pages';
import {
  AlarmClock,
  Ban,
  BookOpen,
  Cake,
  ChartColumn,
  CircleHelp,
  Gavel,
  Gift,
  Handshake,
  Hash,
  LayoutDashboard,
  LifeBuoy,
  Lightbulb,
  ListChecks,
  type LucideIcon,
  Mail,
  MessageCircleQuestionMark,
  MessageSquareText,
  Moon,
  Pin,
  Rss,
  Rocket,
  ScrollText,
  Smile,
  Sparkles,
  Star,
  Tag,
  Terminal,
  Ticket,
  TrendingUp,
  UserPlus,
  Users,
  Volume2,
} from 'lucide-react';

export type GuideSlug = keyof Messages['guides'];

/** A page of the documentation. Its text is in docs/, in a file with the same name. */
export interface Guide {
  /** What it's called and about is in the messages under `guides`. */
  slug: GuideSlug;
  icon: LucideIcon;
  /** The feature it's about, for links from the dashboard. */
  feature?: FeatureName;
}

export interface GuideGroup {
  /** In the messages under `docs.groups`. */
  label: keyof Messages['docs']['groups'];
  guides: Guide[];
}

export const BASICS: GuideGroup = {
  label: 'basics',
  guides: [
    { slug: 'getting-started', icon: Rocket },
    { slug: 'dashboard', icon: LayoutDashboard },
    { slug: 'commands', icon: Terminal },
    { slug: 'troubleshooting', icon: LifeBuoy },
    { slug: 'feedback', icon: MessageCircleQuestionMark },
    { slug: 'blacklist', icon: Ban },
  ],
};

/** The icon of each feature's guide, and the feature it's about, for links from the dashboard. Their order and groups are the catalog's. */
const FEATURE_GUIDES: Record<string, Omit<Guide, 'slug'>> = {
  pokedex: { icon: BookOpen },
  guess: { icon: CircleHelp },
  'friend-codes': { icon: Handshake },
  actions: { icon: Smile },
  counting: { icon: Hash, feature: 'counting' },
  leveling: { icon: TrendingUp, feature: 'leveling' },
  birthdays: { icon: Cake, feature: 'birthdays' },
  giveaways: { icon: Gift, feature: 'giveaways' },
  starboard: { icon: Star, feature: 'starboard' },
  suggestions: { icon: Lightbulb, feature: 'suggestions' },
  modmail: { icon: Mail, feature: 'modmail' },
  welcome: { icon: UserPlus, feature: 'welcome' },
  'custom-messages': { icon: MessageSquareText, feature: 'custom-messages' },
  tags: { icon: Tag, feature: 'tags' },
  'role-menus': { icon: ListChecks, feature: 'role-menus' },
  'sticky-messages': { icon: Pin, feature: 'sticky-messages' },
  'social-alerts': { icon: Rss, feature: 'social-alerts' },
  tickets: { icon: Ticket, feature: 'tickets' },
  moderation: { icon: Gavel },
  'role-tools': { icon: Users },
  logs: { icon: ScrollText, feature: 'logs' },
  'temporary-voice': { icon: Volume2, feature: 'temporary-voice' },
  'stats-channels': { icon: ChartColumn, feature: 'stats-channels' },
  'bot-look': { icon: Sparkles },
  reminders: { icon: AlarmClock },
  away: { icon: Moon },
};

/** The guides about what the bot can do, in the catalog's groups and order, like everywhere else. */
export const FEATURES: GuideGroup[] = CATALOG_GROUPS.map((label) => ({
  label,
  guides: CATALOG_ENTRIES.filter((entry) => entry.group === label && entry.guide !== false).map(({ slug }) => {
    const details = FEATURE_GUIDES[slug];
    if (!details) throw new Error(`The guide ${slug} of the catalog has no icon`);
    return { slug: slug as GuideSlug, ...details };
  }),
}));

export const GROUPS = [BASICS, ...FEATURES];

/** Every guide, in the order they're read in. */
export const GUIDES = GROUPS.flatMap(({ guides }) => guides);

export function guideOf(slug: GuideSlug) {
  const guide = GUIDES.find((candidate) => candidate.slug === slug);
  if (!guide) throw new Error(`There's no guide called ${slug}`);
  return guide;
}

export const guidePath = (slug: GuideSlug) => `/docs/${slug}`;

/** The guide for a feature of the dashboard. */
export function guideFor(feature: FeatureName) {
  const guide = GUIDES.find((candidate) => candidate.feature === feature);
  if (!guide) throw new Error(`There's no guide for ${feature}`);
  return guide;
}

/** The guides for pages of the dashboard that aren't a feature's settings, a server's or their own, by their path. The others are about the dashboard itself. */
const PAGE_GUIDES: Record<string, GuideSlug> = {
  cases: 'moderation',
  reminders: 'reminders',
  birthday: 'birthdays',
  'friend-codes': 'friend-codes',
  away: 'away',
  feedback: 'feedback',
  'role-tools': 'role-tools',
  'bot-look': 'bot-look',
};

/** The guide for a page of the dashboard, like a feature's for its settings, or none for the admin pages. */
export function guideAt(address: string): GuideSlug | null {
  const feature = featureAt(address);
  if (feature) return guideFor(feature.feature).slug;
  const [, dashboard, server, path] = address.split('/');
  if (dashboard !== 'dashboard' || !server || server === 'admin') return null;
  // Only its own pages, not what every object has, like /dashboard/1/constructor
  return path && Object.hasOwn(PAGE_GUIDES, path) ? PAGE_GUIDES[path]! : 'dashboard';
}
