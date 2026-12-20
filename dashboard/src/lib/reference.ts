import 'server-only';

import type { Messages } from 'next-intl';

import german from '../../docs/de/reference.json';
import english from '../../docs/en/reference.json';
import type { Locale } from '@/i18n/locales';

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
  /** Its name in English, which the guides use. */
  id: string;
  name: string;
  category: string;
  /** Typed in the chat, or picked under Apps in the menu of a person or a message. */
  kind: 'slash' | 'user' | 'message';
  description: string | null;
  permissions: string | null;
  /** Whether it also works outside of servers with the bot. */
  everywhere: boolean;
  options: CommandOption[];
  subcommands: { id: string; name: string; description: string; options: CommandOption[] }[];
}

interface Reference {
  commands: BotCommand[];
  settings: Partial<Record<string, Described[]>>;
  placeholders: Described[];
  dateStyles: Described[];
}

const REFERENCES: Record<Locale, Reference> = { en: english as Reference, de: german as Reference };
export const referenceIn = (locale: Locale) => REFERENCES[locale];

/** The categories in the order they're listed in, with where their names are in the messages. */
export const CATEGORIES = {
  pokemon: 'docs.categories.pokemon',
  fun: 'docs.categories.fun',
  counting: 'guides.counting.title',
  leveling: 'guides.leveling.title',
  birthday: 'guides.birthdays.title',
  giveaway: 'guides.giveaways.title',
  starboard: 'guides.starboard.title',
  suggestions: 'guides.suggestions.title',
  welcome: 'guides.welcome.title',
  messages: 'guides.custom-messages.title',
  tags: 'guides.tags.title',
  'role-menu': 'guides.role-menus.title',
  sticky: 'guides.sticky-messages.title',
  tickets: 'guides.tickets.title',
  moderation: 'guides.moderation.title',
  logs: 'guides.logs.title',
  'temp-voice': 'guides.temporary-voice.title',
  reminders: 'docs.categories.reminders',
  afk: 'docs.categories.afk',
  'bot-look': 'guides.bot-look.title',
  general: 'docs.categories.general',
} as const;

/** What the commands in Discord's menus do is in the messages, as they can't have a description there. */
export type MenuCommand = keyof Messages['docs']['menus'];

/** Where a command is on the page with all of them. Some have the same name as a menu. */
export const commandId = ({ kind, id }: BotCommand) => `${kind}-${id.toLowerCase().replaceAll(' ', '-')}`;

/** A command as it's called in a language, from how it's written in the guides, like `/counting-config setup`. Other texts stay. */
export function localizeCommand(text: string, locale: Locale) {
  const [, id, subId, rest = ''] = /^\/([\w-]+)(?: ([\w-]+))?(.*)$/.exec(text) ?? [];
  const command = referenceIn(locale).commands.find((candidate) => candidate.kind === 'slash' && candidate.id === id);
  if (!command) return text;
  const subcommand = command.subcommands.find((candidate) => candidate.id === subId);
  return `/${[command.name, subcommand?.name ?? subId].filter(Boolean).join(' ')}${rest}`;
}
