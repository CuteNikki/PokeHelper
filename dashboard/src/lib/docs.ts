import type { FeatureName } from 'bot/api';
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
  Star,
  Terminal,
  Ticket,
  TrendingUp,
  UserPlus,
  Volume2,
} from 'lucide-react';

/** A page of the documentation. Its text is in docs/, in a file with the same name. */
export interface Guide {
  slug: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** The feature it's about, for links from the dashboard. */
  feature?: FeatureName;
}

export interface GuideGroup {
  label: string;
  guides: Guide[];
}

export const BASICS: GuideGroup = {
  label: 'Basics',
  guides: [
    { slug: 'getting-started', title: 'Getting started', description: 'Add the bot and set up your first feature', icon: Rocket },
    { slug: 'dashboard', title: 'Dashboard', description: 'Change settings in your browser', icon: LayoutDashboard },
    { slug: 'commands', title: 'All commands', description: 'What each one does and who can use it', icon: Terminal },
    { slug: 'troubleshooting', title: 'Troubleshooting', description: "When something doesn't work", icon: LifeBuoy },
  ],
};

export const FEATURES: GuideGroup[] = [
  {
    label: 'Games and fun',
    guides: [
      { slug: 'counting', title: 'Counting', description: 'Count up together, without mistakes', icon: Hash, feature: 'counting' },
      { slug: 'guess', title: "Who's that Pokémon?", description: 'Guess it from its silhouette', icon: CircleHelp },
      { slug: 'pokedex', title: 'Pokédex', description: 'Any Pokémon, move, item or place', icon: BookOpen },
      { slug: 'friend-codes', title: 'Friend codes', description: "Everyone's codes in one place", icon: Handshake },
      { slug: 'actions', title: 'Actions', description: 'GIFs to hug, pat and poke each other', icon: Smile },
    ],
  },
  {
    label: 'Community',
    guides: [
      { slug: 'leveling', title: 'Leveling', description: 'XP for chatting and voice', icon: TrendingUp, feature: 'leveling' },
      { slug: 'birthdays', title: 'Birthdays', description: 'Announcements and a role for the day', icon: Cake, feature: 'birthday' },
      { slug: 'giveaways', title: 'Giveaways', description: 'Prizes, entries and fair draws', icon: Gift, feature: 'giveaway' },
      { slug: 'starboard', title: 'Starboard', description: 'The messages everyone liked most', icon: Star, feature: 'starboard' },
      { slug: 'suggestions', title: 'Suggestions', description: 'Ideas that members vote on', icon: Lightbulb, feature: 'suggestions' },
    ],
  },
  {
    label: 'Messages',
    guides: [
      { slug: 'welcome', title: 'Welcome and leave', description: 'Greet who joins, and say goodbye', icon: UserPlus, feature: 'welcome' },
      { slug: 'custom-messages', title: 'Custom messages', description: 'Posts with pictures and buttons', icon: MessageSquareText, feature: 'messages' },
      { slug: 'role-menus', title: 'Role menus', description: 'Members pick their own roles', icon: ListChecks, feature: 'role-menu' },
      { slug: 'sticky-messages', title: 'Sticky messages', description: 'Stay at the bottom of a channel', icon: Pin, feature: 'sticky' },
    ],
  },
  {
    label: 'Server and tools',
    guides: [
      { slug: 'tickets', title: 'Tickets', description: 'Private talks with your team', icon: Ticket, feature: 'tickets' },
      { slug: 'moderation', title: 'Moderation', description: 'Warns, timeouts and bans, with a history', icon: Gavel },
      { slug: 'logs', title: 'Server logs', description: 'What happened on the server', icon: ScrollText, feature: 'logs' },
      { slug: 'temporary-voice', title: 'Temporary voice', description: 'A voice channel for whoever wants one', icon: Volume2, feature: 'temp-voice' },
      { slug: 'reminders', title: 'Reminders', description: 'Once or repeating, in your timezone', icon: AlarmClock },
      { slug: 'away', title: 'Away', description: "Tell people you're gone for a while", icon: Moon },
    ],
  },
];

export const GROUPS = [BASICS, ...FEATURES];

/** Every guide, in the order they're read in. */
export const GUIDES = GROUPS.flatMap(({ guides }) => guides);

export const guidePath = (slug: string) => `/docs/${slug}`;

/** The guide for a feature of the dashboard. */
export const guideFor = (feature: FeatureName) => {
  const guide = GUIDES.find((candidate) => candidate.feature === feature);
  return guide && guidePath(guide.slug);
};
