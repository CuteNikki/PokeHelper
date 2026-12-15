import reference from '../../docs/reference.json';

/** What the bot says about its commands and settings, written by `bun run docs` in the bot's folder. */

export interface Described {
  label: string;
  description: string;
}

interface CommandOption {
  name: string;
  description: string;
  required: boolean;
}

export interface BotCommand {
  name: string;
  category: string;
  /** Typed in the chat, or picked under Apps in the menu of a person or a message. */
  kind: 'slash' | 'user' | 'message';
  description: string | null;
  permissions: string | null;
  /** Whether it also works outside of servers with the bot. */
  everywhere: boolean;
  options: CommandOption[];
  subcommands: { name: string; description: string; options: CommandOption[] }[];
}

export const COMMANDS = reference.commands as BotCommand[];
export const SETTINGS: Partial<Record<string, Described[]>> = reference.settings;
export const PLACEHOLDERS: Described[] = reference.placeholders;
export const DATE_STYLES: Described[] = reference.dateStyles;

/** The categories in the order they're listed in, with what they're called. */
export const CATEGORIES: Record<string, string> = {
  pokemon: 'Pokémon',
  fun: 'Actions',
  counting: 'Counting',
  leveling: 'Leveling',
  birthday: 'Birthdays',
  giveaway: 'Giveaways',
  starboard: 'Starboard',
  suggestions: 'Suggestions',
  welcome: 'Welcome and leave',
  messages: 'Custom messages',
  'role-menu': 'Role menus',
  sticky: 'Sticky messages',
  tickets: 'Tickets',
  moderation: 'Moderation',
  logs: 'Server logs',
  'temp-voice': 'Temporary voice',
  reminders: 'Reminders',
  afk: 'Away',
  general: 'General',
};

/** What the commands in Discord's menus do, which can't have a description there. */
export const MENU_ABOUT: Partial<Record<string, string>> = {
  'Add role menu': 'Let members react to that message to get roles',
  'Edit message': 'Change a message the bot posted, or copy any other into a new one',
  'Friend codes': 'See their friend codes',
  Interact: 'Hug, pat or poke them with a GIF',
  'Manage giveaway': 'End, change, cancel or draw that giveaway again',
  Moderation: 'See their cases, and warn, time out, kick or ban them',
  Rank: 'See their level and XP',
  React: 'Answer that message with a GIF',
  'User info': 'See their account, when they joined and their roles',
};

/** What has to be right-clicked for a command that isn't typed. */
const TARGETS = { user: 'member', message: 'message' };

/** How to get to a command, step by step, like `/rank` or `Right-click a member`, `Apps`, `Rank`. */
export const stepsOf = ({ kind, name }: BotCommand) => (kind === 'slash' ? [`/${name}`] : [`Right-click a ${TARGETS[kind]}`, 'Apps', name]);

/** Where a command is on the page with all of them. Some have the same name as a menu. */
export const commandId = ({ kind, name }: BotCommand) => `${kind}-${name.toLowerCase().replaceAll(' ', '-')}`;
