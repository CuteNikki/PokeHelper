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

/** A command the way it's used, like `/rank` or `Apps > Rank`. */
export const usageOf = ({ kind, name }: BotCommand) => (kind === 'slash' ? `/${name}` : `Apps > ${name}`);

/** Where a command is on the page with all of them. Some have the same name as a menu. */
export const commandId = ({ kind, name }: BotCommand) => `${kind}-${name.toLowerCase().replaceAll(' ', '-')}`;
