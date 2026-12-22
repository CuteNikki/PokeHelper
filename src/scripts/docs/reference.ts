import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  InteractionContextType,
  type Locale,
  type LocalizationMap,
  PermissionsBitField,
} from 'discord.js';
import i18next from 'i18next';

import { isValidCommand } from 'loading/commands';

import { loadCommandTranslations, localizeCommand } from 'utility/commandLocalization';
import { formatPermissions } from 'utility/discord';
import { CATALOG, CATALOG_GROUPS } from 'utility/catalog';
import { getFilesFrom } from 'utility/files';
import { MAX_WINNERS } from 'database/giveaways';
import { getTranslate } from 'utility/i18next';
import { DATE_STYLES, PLACEHOLDER_NAMES } from 'utility/welcome/placeholders';

/**
 * What the website's documentation takes from the bot's own code: every command, setting and placeholder, with what the bot says about
 * them. The guides around them are written by hand, in dashboard/docs.
 */

export interface CommandOption {
  name: string;
  description: string;
  required: boolean;
}

export interface Subcommand {
  /** Its name in English, which the guides are written with. */
  id: string;
  name: string;
  description: string;
  options: CommandOption[];
}

export interface CommandEntry {
  /** Its name in English, as with subcommands. */
  id: string;
  name: string;
  /** The folder its file is in, like `pokemon`. */
  category: string;
  /** Typed in the chat, or picked under Apps in the menu of a person or a message. */
  kind: 'slash' | 'user' | 'message';
  /** Menus have none. */
  description: string | null;
  /** The permissions someone needs to see it, as Discord calls them. */
  permissions: string | null;
  /** Whether it also works outside of servers with the bot, like in DMs. */
  everywhere: boolean;
  options: CommandOption[];
  subcommands: Subcommand[];
}

export interface Described {
  label: string;
  description: string;
}

export interface Reference {
  commands: CommandEntry[];
  /** By where their texts are, like `counting.settings`. */
  settings: Record<string, Described[]>;
  placeholders: Described[];
  dateStyles: Described[];
}

/** Only in the developers' own server. */
const HIDDEN_CATEGORY = 'dev';

const SETTINGS = [
  'birthday.settings',
  'botLook.settings',
  'counting.settings',
  'customMessages.settings',
  'giveaway.settings',
  'leveling.settings',
  'logs.settings',
  'logs.settings.events',
  'modmail.settings',
  'roleMenu.settings',
  'starboard.settings',
  'statsChannels.settings',
  'socialAlerts.settings',
  'suggestions.settings',
  'tags.settings',
  'tempVoice.config',
  'tickets.config',
  'tickets.config.type',
  'welcome.settings',
  'welcome.settings.leave',
  'welcome.settings.roles',
  'welcome.settings.welcome',
];

const KINDS: Partial<Record<ApplicationCommandType, CommandEntry['kind']>> = {
  [ApplicationCommandType.User]: 'user',
  [ApplicationCommandType.Message]: 'message',
};

interface Localized {
  name_localizations?: LocalizationMap | null;
  description_localizations?: LocalizationMap | null;
}

interface RawOption extends Localized {
  type: ApplicationCommandOptionType;
  name: string;
  description: string;
  required?: boolean;
  options?: RawOption[];
}

interface RawCommand extends Localized {
  type?: ApplicationCommandType;
  name: string;
  description?: string;
  default_member_permissions?: string | null;
  contexts?: InteractionContextType[] | null;
  options?: RawOption[];
}

/** Texts as they're read outside of Discord, where commands like `{{command.sticky list}}` aren't links and nothing is numbered. */
const asPlain = (text: string) =>
  text
    .replace(/\{\{command\.([^}]+)\}\}/g, '`/$1`')
    .replace('{{max}}', String(MAX_WINNERS))
    .replace(' {{number}}', '');

const isSubcommand = (option: RawOption) => option.type === ApplicationCommandOptionType.Subcommand;

/** The texts of a language, which the languages' own codes are used for as Discord locales. English ones aren't translations. */
const nameIn = ({ name, name_localizations }: RawOption | RawCommand, language: string) => name_localizations?.[language as Locale] ?? name;
const aboutIn = ({ description, description_localizations }: RawOption | RawCommand, language: string) =>
  description_localizations?.[language as Locale] ?? description ?? '';

const describeOptions = (options: RawOption[] = [], language: string): CommandOption[] =>
  options
    .filter((option) => !isSubcommand(option))
    .map((option) => ({ name: nameIn(option, language), description: aboutIn(option, language), required: option.required ?? false }));

async function describeCommands(language: string): Promise<CommandEntry[]> {
  const t = getTranslate(language);
  const translations = loadCommandTranslations();
  const entries: CommandEntry[] = [];
  for (const file of await getFilesFrom('src/handlers/commands')) {
    const command = ((await import(file)) as { default: unknown }).default;
    const category = file.split('/').at(-2) ?? '';
    if (!isValidCommand(command) || category === HIDDEN_CATEGORY) continue;

    const raw = localizeCommand(command.options.data.toJSON() as RawCommand, translations);
    const kind = (raw.type && KINDS[raw.type]) || 'slash';
    const permissions = raw.default_member_permissions ? new PermissionsBitField(BigInt(raw.default_member_permissions)).toArray() : [];
    entries.push({
      id: raw.name,
      name: nameIn(raw, language),
      category,
      kind,
      description: aboutIn(raw, language) || null,
      permissions: permissions.length > 0 ? formatPermissions(permissions, t) : null,
      // Without contexts, Discord allows all of them
      everywhere: raw.contexts?.includes(InteractionContextType.BotDM) ?? true,
      options: describeOptions(raw.options, language),
      subcommands: (raw.options ?? []).filter(isSubcommand).map((option) => ({
        id: option.name,
        name: nameIn(option, language),
        description: aboutIn(option, language),
        options: describeOptions(option.options, language),
      })),
    });
  }
  return entries.sort((a, b) => a.category.localeCompare(b.category) || a.kind.localeCompare(b.kind) * -1 || a.id.localeCompare(b.id));
}

const isDescribed = (value: unknown): value is Described =>
  typeof value === 'object' &&
  value !== null &&
  'label' in value &&
  'description' in value &&
  typeof value.label === 'string' &&
  typeof value.description === 'string';

function describeSettings(path: string, language: string): Described[] {
  const texts: unknown = i18next.getResource(language, 'messages', path);
  if (typeof texts !== 'object' || texts === null) throw new Error(`There are no settings at ${path}`);
  return Object.values(texts)
    .filter(isDescribed)
    .map(({ label, description }) => ({ label: asPlain(label), description: asPlain(description) }));
}

/** The texts' keys can't have dots in them. */
const aboutKey = (name: string) => name.replaceAll('.', '-');

/** Needs i18next to be ready. */
export async function buildReference(language: string): Promise<Reference> {
  const about = i18next.getResource(language, 'messages', 'welcome.list.about') as Record<string, string>;
  const styles = i18next.getResource(language, 'messages', 'welcome.list.styleNames') as Record<string, string>;
  return {
    commands: await describeCommands(language),
    settings: Object.fromEntries(SETTINGS.map((path) => [path, describeSettings(path, language)])),
    placeholders: PLACEHOLDER_NAMES.map((name) => ({ label: `{${name}}`, description: about[aboutKey(name)] ?? '' })),
    dateStyles: Object.keys(DATE_STYLES).map((style) => ({ label: style, description: styles[style] ?? '' })),
  };
}

/** Next to the guides in that language. */
export const referenceFile = (language: string) => `dashboard/docs/${language}/reference.json`;

/** Where the dashboard finds the list of what the bot can do, in the order it's listed everywhere. */
export const CATALOG_FILE = 'dashboard/src/lib/catalog.json';

export const writeCatalog = () => `${JSON.stringify({ groups: CATALOG_GROUPS, entries: CATALOG }, null, 2)}\n`;

export const writeReference = (reference: Reference) => `${JSON.stringify(reference, null, 2)}\n`;
