import {
  ActionRowBuilder,
  type Attachment,
  type BaseInteraction,
  bold,
  ButtonBuilder,
  ButtonStyle,
  channelMention,
  ChannelSelectMenuBuilder,
  ChannelType,
  type Client,
  ContainerBuilder,
  type Guild,
  type GuildMember,
  hyperlink,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  type PermissionsString,
  roleMention,
  RoleSelectMenuBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';
import { formatPermissions } from 'utility/discord';
import type { IconName } from 'utility/icons';
import { buttonIcon, switchIcon } from 'utility/emojis';
import { getTranslate, type Translate } from 'utility/i18next';
import { diffSettings, recordChange } from 'utility/history';

import { formatNumber } from 'utility/duration';
import { isLockedEmoji } from 'utility/emoji';
import { messageOf, type ResponsePayload } from 'utility/response';
import { DiscordLimits } from 'utility/discordLimits';
import { createResponse } from 'utility/response';
import { getRoleProblem, isRoleAboveMember } from 'utility/roles';
import { download } from 'utility/messages/manage';
import { quote, shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/**
 * Custom IDs of settings components are `settings:<panel>:<page>:<setting>:<argument>:<shown>`.
 * The argument says which entry a button belongs to or what a select does, and `-` when there's none.
 * Buttons carry the value they showed, so a click on a panel that's out of date can be detected.
 */
export const SETTINGS_CUSTOM_ID_PREFIX = 'settings:';
/** The page of panels without categories. */
const SINGLE_PAGE = '_';
/** The channels role menus and custom messages are posted in, which stay there rather than scroll by in a voice channel's chat. */
export const POST_CHANNEL_TYPES: ChannelType[] = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
/** Channels messages are sent in (voice chats included) plus categories, for settings that leave out or only use channels. */
export const MESSAGE_CHANNEL_TYPES = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.GuildVoice,
  ChannelType.GuildForum,
  ChannelType.GuildCategory,
];

/** The key of the select that switches between categories. */
const PAGE_KEY = '_page';
/** Placeholder in custom IDs for a missing argument or shown value. */
const NONE = '-';
/** In place of the shown value, marks the custom ID of a popup. */
const MODAL_MARK = 'modal';
/** How much of a text setting is shown in the panel. */
const TEXT_PREVIEW_LENGTH = 300;

/** The tips of a page: the list, or the category's list for panels with categories. Anything else is no tips. */
export function tipsFor(tips: unknown, page: string): string[] {
  const list = Array.isArray(tips) ? tips : tips && typeof tips === 'object' ? (tips as Record<string, unknown>)[page] : null;
  return Array.isArray(list) ? list.filter((tip): tip is string => typeof tip === 'string') : [];
}

/** Who uses a panel, and where. */
export interface SettingsContext {
  client: Client;
  /** The server the panel is used in, null in DMs. Server panels are only used in servers. */
  guild: Guild | null;
  userId: string;
  /** Who uses it in a server, who can only pick roles below their own highest role for settings that give them out. */
  member?: GuildMember;
}

interface BaseSetting<C, V> {
  /** Identifies the setting within its panel, used in the custom ID. */
  key: string;
  /** The category the setting is shown in, for panels with categories. */
  category?: string;
  label: (t: Translate) => string;
  description: (t: Translate) => string;
  /** The value a new configuration starts with, shown under the description. */
  defaultValue?: V;
  get: (config: C) => V;
  /** Save a new value. scopeId is the server's ID, or the user's for personal settings. */
  set: (scopeId: string, value: V, context: SettingsContext) => Promise<unknown>;
  /** Whether the setting is hidden right now, like one that only matters once another is turned on. */
  hidden?: (config: C) => boolean;
}

/** A boolean, toggled with a button. */
export type BooleanSetting<C> = BaseSetting<C, boolean> & { type: 'boolean' };
/** One of a few options, cycled through with a button, or picked with a select when there are too many to cycle through. */
export type ChoiceSetting<C> = BaseSetting<C, string> & {
  type: 'choice';
  options: { value: string; label: (t: Translate) => string }[];
  /** Picked with a select, which shows this while the value is none of the options. */
  select?: { placeholder: (t: Translate) => string };
};
/** A channel, picked with a channel select. Without `required`, the selection can be cleared. */
export type ChannelSetting<C> = BaseSetting<C, string | null> & {
  type: 'channel';
  channelTypes: ChannelType[];
  required?: boolean;
  /** Permissions the bot needs in the channel. The select shows what the user can see, not the bot, so channels missing them are refused. */
  botPermissions?: PermissionsString[];
  /** Why a channel can't be picked, like one that's already used for something else, or null if it can. */
  refusal?: (channelId: string, t: Translate, guild: Guild) => Promise<string | null>;
};
/** A role, picked with a role select. Without `required`, the selection can be cleared. */
export type RoleSetting<C> = BaseSetting<C, string | null> & {
  type: 'role';
  required?: boolean;
  /** Whether the bot has to be able to give the role to members, which refuses roles it can't and warns about saved ones. */
  assignable?: boolean;
};
/** Several channels, picked at once with a channel select. */
export type ChannelsSetting<C> = BaseSetting<C, string[]> & { type: 'channels'; channelTypes: ChannelType[]; max: number };
/** Several roles, picked at once with a role select. */
export type RolesSetting<C> = BaseSetting<C, string[]> & {
  type: 'roles';
  max: number;
  /** Whether the bot has to be able to give the roles to members, which refuses new roles it can't and warns about saved ones. */
  assignable?: boolean;
};
/** A text, typed into a popup with a button. Submitting it empty clears it, which uses the default instead. */
export type TextSetting<C> = Omit<BaseSetting<C, string | null>, 'defaultValue'> & {
  type: 'text';
  maxLength: number;
  /** Whether the text can have several lines. */
  paragraph?: boolean;
  placeholder?: (t: Translate) => string;
  /** The text used while none is set, shown in the popup to start from. */
  defaultText?: (t: Translate, config: C) => string;
  /** How the text is shown in the panel, like a date in the user's language. */
  formatValue?: (value: string, t: Translate) => string;
  /** Check what was typed, like an emoji against the server's own. Returns why it isn't valid, or null if it is. */
  validate?: (text: string, t: Translate, context: SettingsContext) => string | null;
  /** Whether it has to be filled in, as there's no default to go back to. */
  required?: boolean;
  /** How a saved text is put into the popup to edit, like mentions turned back into the names they were typed as. */
  editValue?: (value: string, context: SettingsContext) => string;
};
/** Several of a list of options that can change, like the servers someone shares with the bot, picked at once with a select. */
export type MultiChoiceSetting<C> = BaseSetting<C, string[]> & {
  type: 'multiChoice';
  /** The options to pick from, at most 25. */
  options: (config: C, context: SettingsContext, t: Translate) => { value: string; label: string }[];
  placeholder: (t: Translate) => string;
  /** Shown in place of the select when there's nothing to pick. */
  noOptions: (t: Translate) => string;
};

/** A picture, uploaded in a popup with a button, which can also take it off to go back to what's worn without one. */
export interface PictureSetting<C> {
  type: 'picture';
  key: string;
  category?: string;
  label: (t: Translate) => string;
  description: (t: Translate) => string;
  /** Shown while there's none, like that the bot wears its global avatar. */
  none: (t: Translate) => string;
  /** What the box that takes the picture off says, like going back to the global avatar. */
  clear: (t: Translate) => string;
  /** The most bytes a picture can have. */
  maxSize: number;
  /** Where the picture is, or null while there's none. */
  get: (config: C) => string | null;
  /** Save a new picture, or null to take it off. Throws a {@link SettingsRefusal} when it can't be saved. */
  set: (scopeId: string, picture: Uint8Array | null, context: SettingsContext) => Promise<unknown>;
  hidden?: (config: C) => boolean;
}

/** A change that can't be saved after all, like a picture Discord turned down, with why, in the user's language. The panel is shown again. */
export class SettingsRefusal extends Error {
  constructor(public reason: (t: Translate) => string) {
    super('A setting could not be saved');
  }
}

/** A channel or role with a value, like a multiplier, the level a reward role is given at, or the emoji of a role. */
export interface Entry<V extends number | string = number> {
  targetId: string;
  value: V;
}

/**
 * A list of channels or roles that each have a value, added and removed with selects.
 * With presets, each entry gets a button cycling through them, then asking for a custom value. Without, adding (or re-adding) asks for the value.
 * The functions are methods because TypeScript checks those loosely enough that number and text settings fit in one list.
 */
interface EntriesSettingBase<C, V extends number | string> {
  type: 'entries' | 'textEntries';
  key: string;
  category?: string;
  label: (t: Translate) => string;
  description: (t: Translate) => string;
  target: 'channel' | 'role';
  /** The channel types that can be added, for channel entries. */
  channelTypes?: ChannelType[];
  /** Whether the bot has to be able to give the roles to members, for role entries. */
  assignable?: boolean;
  /** The most entries there can be. With presets, keep it at 10 at most, as a message can only have 40 components. */
  max: number;
  /** The values the button of an entry cycles through. */
  presets?: V[];
  /** The value new entries start with, with presets. */
  defaultValue?: V;
  formatValue(value: V, t: Translate): string;
  /** How an entry is listed without presets, like `Level 5: @Role`. */
  formatEntry?(target: string, value: string): string;
  /** The popup that asks for a value. */
  input: {
    label: (t: Translate) => string;
    placeholder?: (t: Translate) => string;
    /** The most characters that can be typed. Defaults to 20. */
    maxLength?: number;
    /** Turn what was typed into a value, or null if it isn't valid. */
    parse(input: string, guild: Guild): V | null;
    invalid: (t: Translate) => string;
  };
  get(config: C): Entry<V>[];
  /** Save the value of an entry, or remove it with null. */
  set(guildId: string, targetId: string, value: V | null): Promise<unknown>;
  hidden?(config: C): boolean;
  /** Runs after an entry was saved, for follow-up work like giving a new reward role to everyone who already qualifies. */
  onSaved?(guild: Guild, targetId: string, value: V | null): void;
}

/** An entries setting with number values, like multipliers, or with text values, like emoji, which is a `textEntries` setting. */
export type EntriesSetting<C, V extends number | string = number> = EntriesSettingBase<C, V> & { type: V extends string ? 'textEntries' : 'entries' };

export type Setting<C> =
  | BooleanSetting<C>
  | ChoiceSetting<C>
  | ChannelSetting<C>
  | RoleSetting<C>
  | ChannelsSetting<C>
  | RolesSetting<C>
  | TextSetting<C>
  | MultiChoiceSetting<C>
  | PictureSetting<C>
  | EntriesSetting<C, number>
  | EntriesSetting<C, string>;

/** Any entries setting, as the panel handles them the same whatever their values are. */
type AnyEntriesSetting<C> = EntriesSettingBase<C, number | string>;

const isEntries = <C>(setting: Setting<C> | AnyEntriesSetting<C>): setting is AnyEntriesSetting<C> =>
  setting.type === 'entries' || setting.type === 'textEntries';

export interface SettingsCategory {
  id: string;
  label: (t: Translate) => string;
  /** The icon in front of it in the select. */
  icon?: IconName;
}

/** A page of a panel, which can be left out for some configurations, like one whose settings all don't apply to it. */
export interface PanelCategory<C> extends SettingsCategory {
  /** Whether the page is left out right now. Its settings should be hidden then too, as an out-of-date panel may still show them. */
  hidden?: (config: C) => boolean;
}

export interface SettingsPanelDefinition<C> {
  /** Identifies the panel, used in the custom IDs. */
  id: string;
  title: (t: Translate) => string;
  /** Permissions needed to change the settings. */
  permissions: PermissionsString[];
  /** Pages the settings are split into, switched with a select. Without categories, all settings are on one page. */
  categories?: PanelCategory<C>[];
  /** Whose settings these are: a server's, which is the default, or the user's own, which can also be used in DMs. */
  scope?: 'guild' | 'user';
  /** Load the configuration, or null if the feature isn't set up. scopeId is the server's ID, or the user's for personal settings. */
  load: (scopeId: string, context: SettingsContext) => Promise<C | null>;
  /** Shown instead of the settings when the feature isn't set up. */
  notConfigured: (t: Translate) => string;
  /** Text shown under the title, like where a role menu is posted. */
  header?: (config: C, context: SettingsContext, t: Translate) => string | null;
  /** Tips shown under the settings, from the translations: a list, or a list per category for panels with categories. */
  /** With what's set, for tips that depend on it, like ones about a kind of item. */
  tips?: (t: Translate, config: C) => unknown;
  /** Buttons shown under the settings, for actions that aren't settings, like deleting a role menu. Panels with categories get the page shown. */
  footer?: (config: C, t: Translate, page: string) => ButtonBuilder[];
  /** Runs after any setting was saved, before the panel is shown again, like to update a posted role menu. */
  onSaved?: (context: SettingsContext) => Promise<unknown>;
  /** Where changes go in the server's history: the dashboard's page, which is the panel's ID by default, and the name of what's changed, for panels of one of several things. */
  history?: { area: string; item?: (config: C) => string | null };
  settings: Setting<C>[];
}

/** A popup asking for a value, which the settings handler shows. */
export interface SettingsModal {
  /** Says what the popup is for, so it can be handled whenever it's submitted, like a button. */
  customId: string;
  title: string;
  label: string;
  placeholder?: string;
  value?: string;
  /** The most characters that can be typed. Defaults to 20. */
  maxLength?: number;
  /** Whether the text can have several lines. */
  paragraph?: boolean;
  /** Whether it can be submitted empty, like to go back to a default text. */
  optional?: boolean;
  /** Takes a picture instead of a text, with a box to take the one there is off. The label is the upload's. */
  upload?: { description: string; clearLabel: string };
  /** Check what was typed or uploaded. Returns an error to show, or how to save it. */
  submit: (input: ModalInput) => { error: string } | { save: () => Promise<unknown> };
}

/** What was sent with a popup: the text typed, or for a picture popup the files uploaded and whether its box was ticked. */
export interface ModalInput {
  text: string;
  files: Attachment[];
  clear: boolean;
}

/**
 * What should happen after a settings component was used. Working this out doesn't save anything yet,
 * so the handler can show a popup first when one is needed, as a popup has to be the first answer to an interaction.
 */
export interface SettingsResult {
  /** The page to show. */
  page: string;
  /** A popup to show, for values that have to be typed. */
  modal?: SettingsModal;
  /** Why the change can't be made, to show the user. */
  error?: string;
  /** Saves the change. Run after the interaction was deferred, as saving can take a moment. */
  save?: () => Promise<unknown>;
  /** The button showed a value that has changed since, so nothing is saved and the panel is refreshed instead. */
  outdated?: boolean;
}

/** What was used: a button, or a select with its selected values. */
export type SettingsInput = { type: 'button' } | { type: 'select'; values: string[] };

/** A settings panel with its configuration type hidden, so panels of different features can be kept together. */
export interface SettingsPanel {
  id: string;
  /** Whose settings these are, a server's or the user's own. */
  scope: 'guild' | 'user';
  /** Needed to change server settings. Personal ones need none. */
  permissions: PermissionsString[];
  /** Render the panel on the given category page, the first by default. */
  render: (context: SettingsContext, t: Translate, page?: string) => Promise<ResponsePayload>;
  /**
   * Whether a button or select of the panel may open a popup, which has to be the first answer. Known without loading anything,
   * so all others are answered right away, as loading the settings can take a moment and Discord gives up after 3 seconds.
   */
  mayShowModal: (id: ParsedSettingsCustomId) => boolean;
  /** Work out what a button or select of the panel should do. */
  handle: (context: SettingsContext, id: ParsedSettingsCustomId, input: SettingsInput, t: Translate) => Promise<SettingsResult>;
  /** Work out what a submitted popup should do, with what was typed into it. */
  submitModal: (context: SettingsContext, id: ParsedSettingsCustomId, input: ModalInput, t: Translate) => Promise<Omit<SettingsResult, 'modal' | 'outdated'>>;
  /** Runs after any setting was saved. */
  onSaved?: (context: SettingsContext) => Promise<unknown>;
  /** The name of a setting in both languages of the dashboard, for the server's history, or null if the panel has none by that key. */
  labelOf: (key: string) => { en: string; de: string } | null;
}

/** How entries of a setting are saved and noted in the history, which needs the server, while the setting only gets its ID. */
const entrySavers = new WeakMap<object, (guild: Guild, targetId: string, value: number | string | null) => Promise<void>>();

const HISTORY_LANGUAGES = { en: getTranslate('en-US'), de: getTranslate('de') };

/**
 * A setting whose changes are noted in the server's history, with its name in both languages of the dashboard. What it was before is
 * loaded again right before saving, as the panel may be old. Personal settings aren't a server's, so they aren't noted.
 */
function notedSetting<C>(definition: SettingsPanelDefinition<C>, setting: Setting<C>): Setting<C> {
  if (definition.scope === 'user') return setting;
  const area = definition.history?.area ?? definition.id;
  const label = { en: setting.label(HISTORY_LANGUAGES.en), de: setting.label(HISTORY_LANGUAGES.de) };
  const note = (guild: Guild, config: C | null, before: unknown, after: unknown) =>
    recordChange({
      guildId: guild.id,
      area,
      action: 'changed',
      item: config && definition.history?.item ? definition.history.item(config) : null,
      fields: diffSettings(guild, before, after).map((field) => ({ ...field, key: setting.key, label })),
    });

  if (setting.type === 'entries' || setting.type === 'textEntries') {
    const entries = { ...setting } as AnyEntriesSetting<C>;
    entrySavers.set(entries, async (guild, targetId, value) => {
      const config = await definition.load(guild.id, { client: guild.client, guild, userId: '' });
      const before = config ? entries.get(config).find((entry) => entry.targetId === targetId) : undefined;
      await entries.set(guild.id, targetId, value);
      note(guild, config, before ? [targetId, before.value] : null, value === null ? null : [targetId, value]);
    });
    return entries as Setting<C>;
  }
  if (setting.type === 'picture') {
    const picture = setting;
    return {
      ...picture,
      async set(scopeId: string, value: Uint8Array | null, context: SettingsContext) {
        const config = await definition.load(scopeId, context);
        const had = config ? picture.get(config) !== null : false;
        const result = await picture.set(scopeId, value, context);
        // Only that it's another picture, or none, as links to pictures say nothing and stop working once they're replaced
        if (context.guild && (had || value !== null)) {
          recordChange({
            guildId: context.guild.id,
            area,
            action: 'changed',
            item: config && definition.history?.item ? definition.history.item(config) : null,
            fields: [{ key: picture.key, label, before: { kind: had ? 'other' : 'none' }, after: { kind: value ? 'other' : 'none' } }],
          });
        }
        return result;
      },
    };
  }
  const plain = setting;
  return {
    ...plain,
    async set(scopeId: string, value: never, context: SettingsContext) {
      const config = await definition.load(scopeId, context);
      const before = config ? plain.get(config) : undefined;
      const result = await plain.set(scopeId, value, context);
      if (context.guild) note(context.guild, config, before, value);
      return result;
    },
  } as Setting<C>;
}

/** The context of a panel used through an interaction, like a command or a click on the panel. */
export function settingsContext(interaction: BaseInteraction): SettingsContext {
  return {
    client: interaction.client,
    guild: interaction.guild,
    userId: interaction.user.id,
    member: interaction.inCachedGuild() ? interaction.member : undefined,
  };
}

/** The server of a server panel. Server panels are only used in servers, so not having one is a bug. */
function requireGuild(context: SettingsContext): Guild {
  if (!context.guild) throw new Error('Server settings were used outside a server');
  return context.guild;
}

export interface ParsedSettingsCustomId {
  panelId: string;
  page: string;
  key: string;
  /** Which entry a button belongs to, or what a select does, for entries settings. */
  argument?: string;
  /** The value a button showed. */
  shown?: string;
}

const customId = (panelId: string, page: string, key: string, argument?: string, shown?: string) =>
  `${SETTINGS_CUSTOM_ID_PREFIX}${panelId}:${page}:${key}:${argument ?? NONE}:${shown ?? NONE}`;

/** Parse the custom ID of a settings component, or null if it isn't one. */
export function parseSettingsCustomId(id: string): ParsedSettingsCustomId | null {
  if (!id.startsWith(SETTINGS_CUSTOM_ID_PREFIX)) return null;
  const [panelId, page, key, argument, shown] = id.slice(SETTINGS_CUSTOM_ID_PREFIX.length).split(':');
  if (!panelId || !page || !key) return null;
  return {
    panelId,
    page,
    key,
    argument: argument && argument !== NONE ? argument : undefined,
    shown: shown && shown !== NONE ? shown : undefined,
  };
}

/**
 * The permissions the bot is missing in a channel, out of the given ones.
 * Unknown when the bot's member or the channel isn't cached, in which case nothing is reported missing.
 */
export function missingBotPermissions(guild: Guild, channelId: string, permissions: PermissionsString[] | undefined): PermissionsString[] {
  if (!permissions?.length) return [];
  const me = guild.members?.me;
  const channel = guild.channels.cache.get(channelId);
  if (!me || !channel) return [];
  const granted = channel.permissionsFor(me);
  return permissions.filter((permission) => !granted.has(permission));
}

/** Why the bot can't give a role to members, or null if it can (or it's not cached). */
function unassignableReason(guild: Guild, roleId: string, t: Translate): string | null {
  const problem = getRoleProblem(guild, roleId);
  return problem ? t(`settings.role.${problem}`) : null;
}

/**
 * Why a role can't be picked for a setting that gives it out. Like in Discord, members need Manage Roles to hand out roles,
 * and can only pick roles below their own highest.
 */
export function roleRefusal(guild: Guild, roleId: string, member: GuildMember | undefined, t: Translate): string | null {
  if (member && member.id !== guild.ownerId && !member.permissions.has('ManageRoles')) return t('settings.role.needManageRoles');
  if (member && isRoleAboveMember(member, roleId)) return t('settings.role.aboveYou', { role: roleMention(roleId) });
  if (getRoleProblem(guild, roleId) === 'dangerous') return t('settings.role.dangerousRefused', { role: roleMention(roleId) });
  const reason = unassignableReason(guild, roleId, t);
  return reason ? t('settings.role.refused', { role: roleMention(roleId), reason }) : null;
}

/** How a value is shown as a default, or in a choice button. */
function formatValue<C>(
  setting: Exclude<Setting<C>, { type: 'entries' | 'textEntries' | 'picture' }>,
  value: boolean | string | string[] | null,
  t: Translate,
): string {
  switch (setting.type) {
    case 'text':
      return typeof value === 'string' ? value : t('settings.none');
    case 'boolean':
      return value ? t('state.on') : t('state.off');
    case 'choice':
      return setting.options.find((option) => option.value === value)?.label(t) ?? String(value);
    case 'channel':
      return typeof value === 'string' ? channelMention(value) : t('settings.none');
    case 'role':
      return typeof value === 'string' ? roleMention(value) : t('settings.none');
    case 'channels':
    case 'roles':
    case 'multiChoice':
      return Array.isArray(value) && value.length > 0 ? value.join(', ') : t('settings.none');
  }
}

function describe<C>(setting: Setting<C> | AnyEntriesSetting<C>, t: Translate, extra: string[] = []): string {
  const lines = [bold(setting.label(t)), subtext(setting.description(t))];
  // A default text is shown in place of the value instead, as it can be long
  if (!isEntries(setting) && setting.type !== 'text' && setting.type !== 'picture' && setting.defaultValue !== undefined) {
    lines.push(subtext(t('settings.default', { value: formatValue(setting, setting.defaultValue, t) })));
  }
  return [...lines, ...extra].join('\n');
}

const mention = (target: 'channel' | 'role', id: string) => (target === 'channel' ? channelMention(id) : roleMention(id));
const exists = (guild: Guild, target: 'channel' | 'role', id: string) => (target === 'channel' ? guild.channels.cache.has(id) : guild.roles.cache.has(id));
/** A name for a select option, which can't show mentions. */
function targetName(guild: Guild, target: 'channel' | 'role', id: string, t: Translate): string {
  const name = target === 'channel' ? guild.channels.cache.get(id)?.name : guild.roles.cache.get(id)?.name;
  return name ? `${target === 'channel' ? '#' : '@'}${name}` : t('settings.unknown', { id });
}

function addSetting<C>(container: ContainerBuilder, context: SettingsContext, panelId: string, page: string, setting: Setting<C>, config: C, t: Translate) {
  switch (setting.type) {
    case 'boolean': {
      const value = setting.get(config);
      container.addSectionComponents(
        new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t))).setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(customId(panelId, page, setting.key, undefined, value ? '1' : '0'))
            .setLabel(formatValue(setting, value, t))
            .setEmoji(switchIcon(value))
            .setStyle(value ? ButtonStyle.Success : ButtonStyle.Secondary),
        ),
      );
      return;
    }
    case 'choice': {
      const value = setting.get(config);
      if (setting.select) {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t))).addActionRowComponents(
          new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(customId(panelId, page, setting.key))
              .setPlaceholder(setting.select.placeholder(t))
              .addOptions(
                setting.options.slice(0, DiscordLimits.selectOptions).map((option) =>
                  new StringSelectMenuOptionBuilder()
                    .setLabel(option.label(t).slice(0, DiscordLimits.optionLabelLength))
                    .setValue(option.value)
                    .setDefault(option.value === value),
                ),
              ),
          ),
        );
        return;
      }
      container.addSectionComponents(
        new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t))).setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(customId(panelId, page, setting.key, undefined, value))
            .setLabel(formatValue(setting, value, t))
            .setEmoji(buttonIcon('refresh-cw'))
            .setStyle(ButtonStyle.Primary),
        ),
      );
      return;
    }
    case 'channel':
    case 'channels': {
      const guild = requireGuild(context);
      const saved = setting.type === 'channel' ? [setting.get(config)].filter((value) => value !== null) : setting.get(config);
      // Only preselect channels that still exist, so a deleted one doesn't break the panel that's needed to replace it
      const existing = saved.filter((value) => guild.channels.cache.has(value));
      const select = new ChannelSelectMenuBuilder()
        .setCustomId(customId(panelId, page, setting.key))
        .setChannelTypes(setting.channelTypes)
        .setPlaceholder(t(setting.type === 'channel' ? 'settings.channel.placeholder' : 'settings.channels.placeholder'))
        .setMinValues(setting.type === 'channel' && setting.required ? 1 : 0)
        .setMaxValues(setting.type === 'channel' ? 1 : Math.min(setting.max, DiscordLimits.selectOptions));
      if (existing.length > 0) select.setDefaultChannels(existing);
      const warning =
        existing.length < saved.length
          ? [t('settings.warning', { warning: t(setting.type === 'channel' ? 'settings.channel.missing' : 'settings.channels.missing') })]
          : [];
      // Permissions can be taken away after the channel was picked
      const missing = setting.type === 'channel' && existing[0] ? missingBotPermissions(guild, existing[0], setting.botPermissions) : [];
      if (missing.length > 0)
        warning.push(t('settings.warning', { warning: t('settings.channel.botPermissions', { permissions: formatPermissions(missing, t) }) }));
      container
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t, warning)))
        .addActionRowComponents(new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(select));
      return;
    }
    case 'role':
    case 'roles': {
      const guild = requireGuild(context);
      const saved = setting.type === 'role' ? [setting.get(config)].filter((value) => value !== null) : setting.get(config);
      const existing = saved.filter((value) => guild.roles.cache.has(value));
      const select = new RoleSelectMenuBuilder()
        .setCustomId(customId(panelId, page, setting.key))
        .setPlaceholder(t(setting.type === 'role' ? 'settings.role.placeholder' : 'settings.roles.placeholder'))
        .setMinValues(setting.type === 'role' && setting.required ? 1 : 0)
        .setMaxValues(setting.type === 'role' ? 1 : Math.min(setting.max, DiscordLimits.selectOptions));
      if (existing.length > 0) select.setDefaultRoles(existing);
      const warning =
        existing.length < saved.length
          ? [t('settings.warning', { warning: t(setting.type === 'role' ? 'settings.role.missing' : 'settings.roles.missing') })]
          : [];
      // The roles or the bot's own roles can change after they were picked
      if (setting.assignable) {
        for (const roleId of existing) {
          const reason = unassignableReason(guild, roleId, t);
          if (!reason) continue;
          const cantAssign =
            setting.type === 'role' ? t('settings.role.cantAssign', { reason }) : t('settings.roles.cantAssign', { role: roleMention(roleId), reason });
          warning.push(t('settings.warning', { warning: cantAssign }));
        }
      }
      container
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t, warning)))
        .addActionRowComponents(new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(select));
      return;
    }
    case 'text': {
      const value = setting.get(config);
      const text = value ?? setting.defaultText?.(t, config) ?? null;
      const shown = text !== null && setting.formatValue ? setting.formatValue(text, t) : text;
      // Quoted, so the text stands apart from the setting's description, and cut short so long texts don't take over the panel
      const preview = shown === null ? t('settings.none') : quote(shorten(shown, TEXT_PREVIEW_LENGTH));
      // An emoji the server lost its boosts for, which the bot leaves out or stands in for until they're back
      const locked = value !== null && isLockedEmoji(value) ? t('settings.warning', { warning: t('settings.text.lockedEmoji') }) : null;
      const extra = [value === null && setting.defaultText ? subtext(t('settings.text.usingDefault')) : null, preview, locked].filter((line) => line !== null);
      container.addSectionComponents(
        new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t, extra))).setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(customId(panelId, page, setting.key))
            .setLabel(t('settings.text.edit'))
            .setEmoji(buttonIcon('pencil'))
            .setStyle(ButtonStyle.Primary),
        ),
      );
      return;
    }
    case 'picture': {
      const url = setting.get(config);
      const value = url ? hyperlink(t('settings.picture.own'), url) : subtext(setting.none(t));
      container.addSectionComponents(
        new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t, [value]))).setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(customId(panelId, page, setting.key))
            .setLabel(t('settings.picture.change'))
            .setEmoji(buttonIcon('image'))
            .setStyle(ButtonStyle.Primary),
        ),
      );
      if (url) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(url)));
      return;
    }
    case 'multiChoice': {
      const options = setting.options(config, context, t).slice(0, DiscordLimits.selectOptions);
      if (options.length === 0) {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t, [setting.noOptions(t)])));
        return;
      }
      const saved = setting.get(config);
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t))).addActionRowComponents(
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(customId(panelId, page, setting.key))
            .setPlaceholder(setting.placeholder(t))
            .setMinValues(0)
            .setMaxValues(options.length)
            .addOptions(
              options.map((option) =>
                new StringSelectMenuOptionBuilder()
                  .setLabel(option.label.slice(0, DiscordLimits.optionLabelLength))
                  .setValue(option.value)
                  .setDefault(saved.includes(option.value)),
              ),
            ),
        ),
      );
      return;
    }
    case 'entries':
    case 'textEntries':
      addEntries(container, requireGuild(context), panelId, page, setting, config, t);
      return;
  }
}

/** A warning for an entry whose channel or role was deleted, or whose role the bot can't give. */
function entryWarning<C>(guild: Guild, setting: AnyEntriesSetting<C>, targetId: string, t: Translate): string {
  if (!exists(guild, setting.target, targetId)) return ` ${t('settings.warning', { warning: t('settings.entries.missing') })}`;
  const reason = setting.target === 'role' && setting.assignable ? unassignableReason(guild, targetId, t) : null;
  return reason ? ` ${t('settings.warning', { warning: reason })}` : '';
}

function addEntries<C>(container: ContainerBuilder, guild: Guild, panelId: string, page: string, setting: AnyEntriesSetting<C>, config: C, t: Translate) {
  const entries = setting.get(config);
  const count = t('settings.entries.count', { count: entries.length, max: formatNumber(setting.max, t) });

  if (setting.presets) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t, [subtext(count)])));
    // Capped so a list over its limit can't exceed the message's component limit. The extras can still be removed with the select
    for (const entry of entries.slice(0, setting.max)) {
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`${mention(setting.target, entry.targetId)}${entryWarning(guild, setting, entry.targetId, t)}`),
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(customId(panelId, page, setting.key, entry.targetId, String(entry.value)))
              .setLabel(setting.formatValue(entry.value, t))
              .setStyle(ButtonStyle.Primary),
          ),
      );
    }
  } else {
    const format = (target: string, value: string) => (setting.formatEntry ? setting.formatEntry(target, value) : `${target}: ${value}`);
    const list =
      entries.length > 0
        ? entries.map(
            (entry) =>
              `- ${format(mention(setting.target, entry.targetId), setting.formatValue(entry.value, t))}${entryWarning(guild, setting, entry.targetId, t)}`,
          )
        : [t('settings.none')];
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(describe(setting, t, [subtext(count), ...list])));
  }

  // Without presets, picking an existing entry asks for its new value, so the select stays available to edit when the list is full
  if (entries.length < setting.max || !setting.presets) {
    const addId = customId(panelId, page, setting.key, 'add');
    const select =
      setting.target === 'channel'
        ? new ChannelSelectMenuBuilder()
            .setCustomId(addId)
            .setChannelTypes(setting.channelTypes ?? [])
            .setPlaceholder(t('settings.entries.addChannel'))
        : new RoleSelectMenuBuilder().setCustomId(addId).setPlaceholder(t(setting.presets ? 'settings.entries.addRole' : 'settings.entries.addOrEditRole'));
    container.addActionRowComponents(new ActionRowBuilder<ChannelSelectMenuBuilder | RoleSelectMenuBuilder>().addComponents(select));
  }

  if (entries.length > 0) {
    container.addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(customId(panelId, page, setting.key, 'remove'))
          .setPlaceholder(t('settings.entries.remove'))
          .addOptions(
            entries.slice(0, DiscordLimits.selectOptions).map((entry) =>
              new StringSelectMenuOptionBuilder()
                .setLabel(targetName(guild, setting.target, entry.targetId, t).slice(0, DiscordLimits.optionLabelLength))
                .setDescription(setting.formatValue(entry.value, t).slice(0, DiscordLimits.optionLabelLength))
                .setValue(entry.targetId),
            ),
          ),
      ),
    );
  }
}

async function saveEntry<C>(guild: Guild, setting: AnyEntriesSetting<C>, targetId: string, value: number | string | null) {
  const save = entrySavers.get(setting);
  await (save ? save(guild, targetId, value) : setting.set(guild.id, targetId, value));
  setting.onSaved?.(guild, targetId, value);
}

function entryModal<C>(
  guild: Guild,
  setting: AnyEntriesSetting<C>,
  id: ParsedSettingsCustomId,
  targetId: string,
  t: Translate,
  current?: number | string,
): SettingsModal {
  return {
    customId: customId(id.panelId, id.page, setting.key, targetId, MODAL_MARK),
    title: t('settings.entries.modalTitle', { target: targetName(guild, setting.target, targetId, t) }).slice(0, DiscordLimits.modalTitleLength),
    label: setting.input.label(t),
    placeholder: setting.input.placeholder?.(t),
    value: current === undefined ? undefined : String(current),
    maxLength: setting.input.maxLength,
    submit({ text }) {
      const value = setting.input.parse(text.trim(), guild);
      if (value === null) return { error: setting.input.invalid(t) };
      return { save: () => saveEntry(guild, setting, targetId, value) };
    },
  };
}

function textModal<C>(context: SettingsContext, scopeId: string, setting: TextSetting<C>, id: ParsedSettingsCustomId, t: Translate, config: C): SettingsModal {
  const current = setting.get(config);
  return {
    customId: customId(id.panelId, id.page, setting.key, undefined, MODAL_MARK),
    title: setting.label(t).slice(0, DiscordLimits.modalTitleLength),
    label: setting.label(t).slice(0, DiscordLimits.modalLabelLength),
    placeholder: setting.placeholder?.(t),
    // Cut to what the field takes, as Discord refuses the popup otherwise, like a welcome text whose mentions can't all turn back
    // into names. Messages are cut at the same length when they're posted, so nothing that shows is lost
    value: (current !== null ? (setting.editValue?.(current, context) ?? current) : setting.defaultText?.(t, config))?.slice(0, setting.maxLength),
    maxLength: setting.maxLength,
    paragraph: setting.paragraph,
    optional: !setting.required,
    submit(input) {
      const text = input.text.trim();
      const invalid = text ? setting.validate?.(text, t, context) : null;
      if (invalid) return { error: invalid };
      // Left empty, or the same as the default, it keeps following the default, like when that's translated
      return { save: () => setting.set(scopeId, text && text !== setting.defaultText?.(t, config) ? text : null, context) };
    },
  };
}

function pictureModal<C>(context: SettingsContext, scopeId: string, setting: PictureSetting<C>, id: ParsedSettingsCustomId, t: Translate): SettingsModal {
  return {
    customId: customId(id.panelId, id.page, setting.key, undefined, MODAL_MARK),
    title: setting.label(t).slice(0, DiscordLimits.modalTitleLength),
    label: t('settings.picture.uploadLabel'),
    upload: { description: t('settings.picture.uploadDescription'), clearLabel: setting.clear(t) },
    submit({ files, clear }) {
      const [file] = files;
      if (file) {
        if (!file.contentType?.startsWith('image/')) return { error: t('settings.picture.notPicture') };
        if (file.size > setting.maxSize) return { error: t('settings.picture.tooBig', { size: formatNumber(setting.maxSize / 1024 / 1024, t) }) };
        return {
          async save() {
            const downloaded = await download(file.url);
            if (!downloaded) throw new SettingsRefusal((tr) => tr('settings.picture.failed'));
            await setting.set(scopeId, downloaded.data, context);
          },
        };
      }
      // Sent without a picture or the box, it stays as it is
      return { save: clear ? () => setting.set(scopeId, null, context) : async () => {} };
    },
  };
}

/** An On/Off row that looks like a boolean setting, for messages that aren't settings panels. */
export function buildSwitchSection(label: string, description: string, on: boolean, customId: string, t: Translate): SectionBuilder {
  return new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`${bold(label)}\n${subtext(description)}`)).setButtonAccessory(
    new ButtonBuilder()
      .setCustomId(customId)
      .setLabel(t(on ? 'state.on' : 'state.off'))
      .setEmoji(switchIcon(on))
      .setStyle(on ? ButtonStyle.Success : ButtonStyle.Secondary),
  );
}

/**
 * Create a settings panel: a message where each setting can be changed in place.
 * Its components are handled by `buttons/settings` and `selects/settings`, which find panels through `settings/index`, so add new ones there.
 */
export function createSettingsPanel<C>(definition: SettingsPanelDefinition<C>): SettingsPanel {
  const settings = definition.settings.map((setting) => notedSetting(definition, setting));
  const findSetting = (key: string) => settings.find((setting) => setting.key === key);
  /** The pages shown for a configuration, or all of them while it isn't loaded. */
  const categoriesFor = (config?: C) => definition.categories?.filter((category) => !config || !category.hidden?.(config)) ?? [];
  const resolvePage = (page?: string, config?: C) => {
    const categories = categoriesFor(config);
    if (categories.length === 0) return SINGLE_PAGE;
    return categories.some((category) => category.id === page) ? page! : categories[0]!.id;
  };

  const scope = definition.scope ?? 'guild';
  const scopeIdOf = (context: SettingsContext) => (scope === 'user' ? context.userId : requireGuild(context).id);
  const isShown = (setting: Setting<C>, config: C) => !setting.hidden?.(config);

  return {
    id: definition.id,
    scope,
    permissions: definition.permissions,
    labelOf(key) {
      const setting = definition.settings.find((entry) => entry.key === key);
      return setting ? { en: setting.label(HISTORY_LANGUAGES.en), de: setting.label(HISTORY_LANGUAGES.de) } : null;
    },

    async render(context, t, requestedPage) {
      const config = await definition.load(scopeIdOf(context), context);
      if (!config) return createResponse(definition.notConfigured(t), 'error');

      const page = resolvePage(requestedPage, config);
      const container = new ContainerBuilder()
        .setAccentColor(ThemeColors.info)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(definition.title(t)));
      const header = definition.header?.(config, context, t);
      if (header) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(header));

      const categories = categoriesFor(config);
      if (categories.length > 0) {
        container.addActionRowComponents(
          new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(customId(definition.id, page, PAGE_KEY)).addOptions(
              categories.map((category) => {
                const option = new StringSelectMenuOptionBuilder()
                  .setLabel(category.label(t))
                  .setValue(category.id)
                  .setDefault(category.id === page);
                return category.icon ? option.setEmoji(buttonIcon(category.icon)) : option;
              }),
            ),
          ),
        );
      }
      // Large, so the title and page select stand apart from the settings, like the buttons at the bottom
      container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

      const settings = definition.settings.filter((setting) => (page === SINGLE_PAGE || setting.category === page) && isShown(setting, config));
      settings.forEach((setting, index) => {
        if (index > 0) container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
        addSetting(container, context, definition.id, page, setting, config, t);
      });

      const tips = tipsFor(definition.tips?.(t, config), page);
      if (tips.length > 0) {
        container
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
          .addTextDisplayComponents(new TextDisplayBuilder().setContent([t('settings.tips'), ...tips.map((tip) => subtext(`• ${tip}`))].join('\n')));
      }

      const footer = definition.footer?.(config, t, page) ?? [];
      if (footer.length > 0) {
        // More space than between settings, so the buttons don't look squished against a select right above them
        container
          .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
          .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(footer));
      }

      return messageOf(container);
    },

    mayShowModal(id) {
      const setting = id.key === PAGE_KEY ? undefined : findSetting(id.key);
      if (!setting) return false;
      if (setting.type === 'text' || setting.type === 'picture') return true;
      // Adding one without presets asks for its value, and so does an entry's button after its last preset
      return (setting.type === 'entries' || setting.type === 'textEntries') && id.argument !== 'remove';
    },

    async handle(context, id, input, t) {
      const page = resolvePage(id.page);
      if (id.key === PAGE_KEY) return { page: resolvePage(input.type === 'select' ? input.values[0] : undefined) };

      const scopeId = scopeIdOf(context);
      const setting = findSetting(id.key);
      const config = await definition.load(scopeId, context);
      if (!setting || !config) return { page };
      // A hidden setting can still be clicked on a panel that's out of date
      if (!isShown(setting, config)) return { page, outdated: true };

      switch (setting.type) {
        case 'boolean': {
          const value = setting.get(config);
          if (id.shown !== (value ? '1' : '0')) return { page, outdated: true };
          return { page, save: () => setting.set(scopeId, !value, context) };
        }
        case 'choice': {
          const value = setting.get(config);
          if (setting.select) {
            // Only options there are can be saved, and picking the one that's already set changes nothing
            const picked = input.type === 'select' ? input.values[0] : undefined;
            if (!picked || picked === value || !setting.options.some((option) => option.value === picked)) return { page };
            return { page, save: () => setting.set(scopeId, picked, context) };
          }
          if (id.shown !== value) return { page, outdated: true };
          const index = setting.options.findIndex((option) => option.value === value);
          const next = setting.options[(index + 1) % setting.options.length];
          return next ? { page, save: () => setting.set(scopeId, next.value, context) } : { page };
        }
        case 'channel':
        case 'role': {
          const guild = requireGuild(context);
          const value = input.type === 'select' ? (input.values[0] ?? null) : null;
          // Discord enforces the minimum, but don't rely on it for required settings
          if (value === null && setting.required) return { page };

          if (value !== null && setting.type === 'channel') {
            const missing = missingBotPermissions(guild, value, setting.botPermissions);
            if (missing.length > 0) {
              return {
                page,
                error: t('settings.channel.botPermissionsRefused', { channel: channelMention(value), permissions: formatPermissions(missing, t) }),
              };
            }
          }
          if (value !== null && setting.type === 'channel' && setting.refusal) {
            const refusal = await setting.refusal(value, t, guild);
            if (refusal) return { page, error: refusal };
          }
          if (value !== null && setting.type === 'role' && setting.assignable) {
            const refusal = roleRefusal(guild, value, context.member, t);
            if (refusal) return { page, error: refusal };
          }
          return { page, save: () => setting.set(scopeId, value, context) };
        }
        case 'channels':
        case 'roles': {
          if (input.type !== 'select') return { page };
          const values = input.values.slice(0, setting.max);
          if (setting.type === 'roles' && setting.assignable) {
            // Only new roles are checked, so roles picked before can be kept or taken away by anyone who can change the setting
            const saved = new Set(setting.get(config));
            for (const roleId of values.filter((value) => !saved.has(value))) {
              const refusal = roleRefusal(requireGuild(context), roleId, context.member, t);
              if (refusal) return { page, error: refusal };
            }
          }
          return { page, save: () => setting.set(scopeId, values, context) };
        }
        case 'multiChoice': {
          if (input.type !== 'select') return { page };
          // Only options there are can be saved, as the select may be out of date
          const options = new Set(setting.options(config, context, t).map((option) => option.value));
          const values = input.values.filter((value) => options.has(value));
          return { page, save: () => setting.set(scopeId, values, context) };
        }
        case 'text':
          return { page, modal: textModal(context, scopeId, setting, id, t, config) };
        case 'picture':
          return { page, modal: pictureModal(context, scopeId, setting, id, t) };
        case 'entries':
        case 'textEntries':
          return { page, ...handleEntries(requireGuild(context), setting, config, id, input, t, context.member) };
      }
    },

    async submitModal(context, id, input, t) {
      const page = resolvePage(id.page);
      const scopeId = scopeIdOf(context);
      const setting = findSetting(id.key);
      const config = await definition.load(scopeId, context);
      if (!setting || !config || !isShown(setting, config)) return { page };

      const modal =
        setting.type === 'text'
          ? textModal(context, scopeId, setting, id, t, config)
          : setting.type === 'picture'
            ? pictureModal(context, scopeId, setting, id, t)
            : (setting.type === 'entries' || setting.type === 'textEntries') && id.argument
              ? entryModal(requireGuild(context), setting, id, id.argument, t)
              : null;
      if (!modal) return { page };

      // Checked again, as the role or the list may have changed while the popup was open
      if ((setting.type === 'entries' || setting.type === 'textEntries') && id.argument) {
        const entries = setting.get(config);
        const isNew = !entries.some((entry) => entry.targetId === id.argument);
        if (isNew && entries.length >= setting.max) return { page, error: t('settings.entries.full', { max: formatNumber(setting.max, t) }) };
        const refusal = isNew && setting.target === 'role' && setting.assignable ? roleRefusal(requireGuild(context), id.argument, context.member, t) : null;
        if (refusal) return { page, error: refusal };
      }

      const result = modal.submit(input);
      return 'error' in result ? { page, error: result.error } : { page, save: result.save };
    },

    onSaved: definition.onSaved,
  };
}

function handleEntries<C>(
  guild: Guild,
  setting: AnyEntriesSetting<C>,
  config: C,
  id: ParsedSettingsCustomId,
  input: SettingsInput,
  t: Translate,
  member: GuildMember | undefined,
): Omit<SettingsResult, 'page'> {
  const entries = setting.get(config);

  if (id.argument === 'remove') {
    const targetId = input.type === 'select' ? input.values[0] : undefined;
    return targetId ? { save: () => saveEntry(guild, setting, targetId, null) } : {};
  }

  if (id.argument === 'add') {
    const targetId = input.type === 'select' ? input.values[0] : undefined;
    if (!targetId) return {};
    const existing = entries.find((entry) => entry.targetId === targetId);
    if (!existing && entries.length >= setting.max) return { error: t('settings.entries.full', { max: formatNumber(setting.max, t) }) };

    if (!existing && setting.target === 'role' && setting.assignable) {
      const refusal = roleRefusal(guild, targetId, member, t);
      if (refusal) return { error: refusal };
    }

    // Without presets, the value is always typed, also to change it for an existing entry
    if (!setting.presets) return { modal: entryModal(guild, setting, id, targetId, t, existing?.value) };
    if (existing) return {};
    const value = setting.defaultValue ?? setting.presets[0] ?? 1;
    return { save: () => saveEntry(guild, setting, targetId, value) };
  }

  // A button of an entry: move to the next preset, and after the last one ask for a custom value
  const entry = entries.find((candidate) => candidate.targetId === id.argument);
  if (!entry || !setting.presets) return { outdated: true };
  if (id.shown !== String(entry.value)) return { outdated: true };

  const index = setting.presets.indexOf(entry.value);
  if (index === setting.presets.length - 1) return { modal: entryModal(guild, setting, id, entry.targetId, t, entry.value) };
  // A custom value starts over at the first preset
  const next = setting.presets[index + 1] ?? setting.presets[0]!;
  return { save: () => saveEntry(guild, setting, entry.targetId, next) };
}
