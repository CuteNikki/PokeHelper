import type { Messages } from 'next-intl';
import type { FeatureName } from 'bot/api';

import { featureAt } from '@/lib/pages';
import {
  AlarmClock,
  BookOpen,
  Cake,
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
  MessageSquareText,
  Moon,
  Pin,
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
  ],
};

export const FEATURES: GuideGroup[] = [
  {
    label: 'games',
    guides: [
      { slug: 'counting', icon: Hash, feature: 'counting' },
      { slug: 'guess', icon: CircleHelp },
      { slug: 'pokedex', icon: BookOpen },
      { slug: 'friend-codes', icon: Handshake },
      { slug: 'actions', icon: Smile },
    ],
  },
  {
    label: 'community',
    guides: [
      { slug: 'leveling', icon: TrendingUp, feature: 'leveling' },
      { slug: 'birthdays', icon: Cake, feature: 'birthday' },
      { slug: 'giveaways', icon: Gift, feature: 'giveaway' },
      { slug: 'starboard', icon: Star, feature: 'starboard' },
      { slug: 'suggestions', icon: Lightbulb, feature: 'suggestions' },
    ],
  },
  {
    label: 'messages',
    guides: [
      { slug: 'welcome', icon: UserPlus, feature: 'welcome' },
      { slug: 'custom-messages', icon: MessageSquareText, feature: 'messages' },
      { slug: 'tags', icon: Tag, feature: 'tags' },
      { slug: 'role-menus', icon: ListChecks, feature: 'role-menu' },
      { slug: 'sticky-messages', icon: Pin, feature: 'sticky' },
    ],
  },
  {
    label: 'server',
    guides: [
      { slug: 'tickets', icon: Ticket, feature: 'tickets' },
      { slug: 'moderation', icon: Gavel },
      { slug: 'logs', icon: ScrollText, feature: 'logs' },
      { slug: 'temporary-voice', icon: Volume2, feature: 'temp-voice' },
      { slug: 'reminders', icon: AlarmClock },
      { slug: 'away', icon: Moon },
      { slug: 'bot-look', icon: Sparkles },
    ],
  },
];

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
  'bot-look': 'bot-look',
};

/** The guide for a page of the dashboard, like a feature's for its settings, or none for the admin pages. */
export function guideAt(address: string): GuideSlug | null {
  const feature = featureAt(address);
  if (feature) return guideFor(feature.feature).slug;
  const [, dashboard, server, path] = address.split('/');
  if (dashboard !== 'dashboard' || !server || server === 'admin') return null;
  return (path && PAGE_GUIDES[path]) || 'dashboard';
}
