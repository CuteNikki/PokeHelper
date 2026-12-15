import type { FeatureName } from 'bot/api';
import {
  Cake,
  Gift,
  Hash,
  Lightbulb,
  ListChecks,
  type LucideIcon,
  MessageSquareText,
  Pin,
  ScrollText,
  Star,
  Ticket,
  TrendingUp,
  UserPlus,
  Volume2,
} from 'lucide-react';

/** A feature's settings. */
export interface FeaturePage {
  feature: FeatureName;
  name: string;
  description: string;
  icon: LucideIcon;
  /** The page under the server's, or none while it's only set up in Discord. */
  path?: string;
  /** The command that sets it up in Discord. */
  command: string;
}

/** Every feature with settings, in the order they're listed in. One gets a path once it has a page. */
export const FEATURE_GROUPS: { label: string; pages: FeaturePage[] }[] = [
  {
    label: 'Messages',
    pages: [
      {
        feature: 'welcome',
        name: 'Welcome and leave',
        description: 'Greet who joins, and say goodbye',
        icon: UserPlus,
        path: 'welcome',
        command: '/welcome-config',
      },
      { feature: 'messages', name: 'Custom messages', description: 'Posts with pictures and buttons', icon: MessageSquareText, command: '/message-config' },
      { feature: 'role-menu', name: 'Role menus', description: 'Members pick their own roles', icon: ListChecks, command: '/role-menu-config' },
      { feature: 'sticky', name: 'Sticky messages', description: 'Stay at the bottom of a channel', icon: Pin, command: '/sticky' },
    ],
  },
  {
    label: 'Community',
    pages: [
      { feature: 'leveling', name: 'Leveling', description: 'XP for chatting and voice', icon: TrendingUp, command: '/leveling-config' },
      { feature: 'birthday', name: 'Birthdays', description: 'Announcements and a role for the day', icon: Cake, command: '/birthday-config' },
      { feature: 'giveaway', name: 'Giveaways', description: 'Prizes, entries and fair draws', icon: Gift, command: '/giveaway' },
      { feature: 'starboard', name: 'Starboard', description: 'The messages everyone liked most', icon: Star, command: '/starboard-config' },
      { feature: 'suggestions', name: 'Suggestions', description: 'Ideas that members vote on', icon: Lightbulb, command: '/suggestion-config' },
      { feature: 'counting', name: 'Counting', description: 'Count up together, without mistakes', icon: Hash, command: '/counting-config' },
    ],
  },
  {
    label: 'Server',
    pages: [
      { feature: 'tickets', name: 'Tickets', description: 'Private talks with your team', icon: Ticket, command: '/ticket-config' },
      { feature: 'temp-voice', name: 'Temporary voice', description: 'A voice channel for whoever wants one', icon: Volume2, command: '/voice-config' },
      { feature: 'logs', name: 'Logs', description: 'What happened on the server', icon: ScrollText, command: '/logs-config' },
    ],
  },
];

export const serverPath = (serverId: string, path?: string) => `/dashboard/${serverId}${path ? `/${path}` : ''}`;
