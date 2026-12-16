import { createHash } from 'node:crypto';

import { ChannelType, type Guild, messageLink, type PermissionsString } from 'discord.js';

import type { Access } from 'api/access';
import { checkPostChannel, checkRoles } from 'api/checks';
import {
  asBoolean,
  asFields,
  asListOf,
  asOneOf,
  asSnowflake,
  asText,
  asTicketContentInput,
  asUniqueList,
  buttonRolesOf,
  checkShownMessages,
  checkTextLength,
  mapTexts,
  orNull,
  withButtonEmojis,
} from 'api/content';
import { ApiError } from 'api/error';
import type {
  TicketContent,
  TicketCreateAnswer,
  TicketMode,
  TicketPanelAnswer,
  TicketPanelProblem,
  TicketPanelSettings,
  TicketPanelStatus,
  TicketsAnswer,
  TicketTypeAnswer,
  TicketTypeProblem,
  TicketTypeSettings,
} from 'api/types';
import { customMessagesOf } from 'api/welcome';

import { getFeatureSwitches } from 'database/features';
import {
  countTicketPanels,
  countTicketTypes,
  createTicketPanel,
  createTicketType,
  deleteTicketType,
  getTicketPanel,
  getTicketPanels,
  getTicketType,
  saveTicketPanel,
  saveTicketType,
  type TicketPanel,
  type TicketTypeWithPanel,
} from 'database/tickets';

import {
  AUTO_CLOSE_HOURS,
  MAX_NAME_FORMAT_LENGTH,
  MAX_NAME_LENGTH,
  MAX_OPEN_CHOICES,
  MAX_QUESTIONS,
  MAX_STAFF_ROLES,
  MAX_TYPE_DESCRIPTION_LENGTH,
} from 'settings/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import { SECOND } from 'utility/duration';
import { MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import { buttonIcon } from 'utility/emojis';
import { guildTranslate } from 'utility/i18next';
import { takeBurst } from 'utility/rateLimit';
import { missingBotPermissions, POST_CHANNEL_TYPES } from 'utility/settings';
import { ThemeColors } from 'utility/theme';
import { canHaveTicketThreads, missingTicketPermissions, TICKET_CHANNEL_PERMISSIONS, TICKET_LOG_PERMISSIONS } from 'utility/tickets/access';
import { ticketNumber } from 'utility/tickets/channel';
import {
  ANSWER_ROOM,
  defaultPanelContent,
  defaultTicketContent,
  PANEL_SLOTS,
  PANEL_TEXT_ID,
  panelContentOf,
  panelDefaultTexts,
  TICKET_SLOTS,
  TICKET_TEXT_ID,
  ticketContentOf,
  ticketDefaultTexts,
  ticketTextLength,
} from 'utility/tickets/content';
import {
  deleteTicketPanel,
  MAX_PANEL_TYPES,
  MAX_TICKET_PANELS,
  moveTicketPanel,
  setTicketsEnabled,
  syncTicketPanelMessage,
  TICKET_PANEL_PERMISSIONS,
} from 'utility/tickets/panel';
import { mentionsToNames, namesToMentions } from 'utility/welcome/mentions';
import { placeholderValues } from 'utility/welcome/message';
import { filledStyles, PLACEHOLDER_NAMES, TICKET_PLACEHOLDER_NAMES } from 'utility/welcome/placeholders';

/** Posting a panel again: a few in a row, but not enough to flood a channel. */
const POST_LIMIT = { uses: 3, window: 30 * SECOND };
/** How long an answer waits for panels' messages, as the dashboard gives up after 10 seconds. */
const MESSAGE_WAIT = 5 * SECOND;
/** The ticket the page shows as an example. */
const EXAMPLE_NUMBER = 42;

const invalid = () => new ApiError('invalid');
const asSettingsText = asText(DiscordLimits.messageTextLength);
const asId = asText(64);

/** Wait for a panel's message, but not longer than the answer can: it goes on either way. */
const settle = async (change: Promise<unknown>) => Promise.race([change, Bun.sleep(MESSAGE_WAIT)]);

/** A text without what's around it, where one that's empty is none. */
const asOptionalText = (value: unknown) => orNull(asSettingsText)(value)?.trim() || null;

function asFilledText(value: unknown): string {
  const text = asOptionalText(value);
  if (!text) throw invalid();
  return text;
}

function asChoice(value: unknown, choices: number[]): number {
  if (typeof value !== 'number' || !choices.includes(value)) throw invalid();
  return value;
}

const hashOf = (settings: unknown) => createHash('sha256').update(JSON.stringify(settings)).digest('hex');

/** Refuse a text that got too long, which mentions written as they're saved can make it. */
function checkLength(text: string | null, max: number) {
  if (text !== null && text.length > max) throw new ApiError('tooLong');
}

/** A name for a new panel or type. */
function asNewName(value: unknown): string {
  const name = asText(MAX_NAME_LENGTH)(value).trim();
  if (!name) throw invalid();
  return name;
}

const asPanelMessage = asTicketContentInput({ slots: PANEL_SLOTS, defaultTexts: Object.values(PANEL_TEXT_ID), hasMember: false });
const asTypeMessage = asTicketContentInput({ slots: TICKET_SLOTS, defaultTexts: Object.values(TICKET_TEXT_ID), hasMember: true });

/** A message as it's saved, with everything in it checked against the server and what the message was before. */
async function messageOf(access: Access, sent: TicketContent, current: TicketContent, maxLength: number): Promise<TicketContent> {
  const { guild } = access;
  const content = withButtonEmojis(mapTexts(sent, namesToMentions, guild), guild.emojis.cache.values());
  checkTextLength(content, maxLength);
  checkRoles(access, buttonRolesOf(content), buttonRolesOf(current));
  checkShownMessages(content, current, await customMessagesOf(guild));
  return content;
}

// Panels

/** The settings as the page sends them, with everything in them checked except for whether they fit the server. */
export function asTicketPanelSettings(value: unknown): TicketPanelSettings {
  const sent = asFields(value);
  return {
    name: asFilledText(sent.name),
    message: asPanelMessage(sent.message),
    channelId: asSnowflake(sent.channelId),
    enabled: asBoolean(sent.enabled),
    useSelect: asBoolean(sent.useSelect),
    typeIds: asUniqueList(asId, MAX_PANEL_TYPES, (id) => id)(sent.typeIds),
  };
}

/** The saved settings, with mentions as they're saved. */
const panelSettingsOf = (panel: TicketPanel): TicketPanelSettings => ({
  name: panel.name,
  message: panelContentOf(panel),
  channelId: panel.channelId,
  enabled: panel.enabled,
  useSelect: panel.useSelect,
  typeIds: panel.types.map(({ id }) => id),
});

const panelVersionOf = (panel: TicketPanel) => hashOf(panelSettingsOf(panel));

/** Where members open tickets from a panel, or why they can't. */
function statusOf(guild: Guild, { channelId, messageId, types }: TicketPanel): TicketPanelStatus {
  const problem = ((): TicketPanelProblem | null => {
    if (!guild.channels.cache.has(channelId)) return 'channelGone';
    if (missingBotPermissions(guild, channelId, TICKET_PANEL_PERMISSIONS).length > 0) return 'permissions';
    if (types.length === 0) return 'noTypes';
    return messageId ? null : 'notPosted';
  })();
  return { problem, url: messageId && messageLink(channelId, messageId, guild.id) };
}

/** What keeps a type's tickets from opening, as it's checked when someone opens one. */
function typeProblem(guild: Guild, type: TicketTypeWithPanel): TicketTypeProblem | null {
  if (missingTicketPermissions(guild, type).length > 0) return 'permissions';
  return type.mode === 'thread' && !canHaveTicketThreads(guild, type.panel.channelId) ? 'noThreads' : null;
}

export async function getTicketPanelList({ guild }: Access): Promise<TicketsAnswer> {
  const [panels, { ticketsEnabled }] = await Promise.all([getTicketPanels(guild.id), getFeatureSwitches(guild.id)]);
  return {
    settings: { enabled: ticketsEnabled },
    panels: panels.map((panel) => ({
      id: panel.id,
      name: panel.name,
      channelId: panel.channelId,
      types: panel.types.length,
      enabled: panel.enabled,
      ...statusOf(guild, panel),
    })),
    limits: { panels: MAX_TICKET_PANELS, name: MAX_NAME_LENGTH },
  };
}

export async function saveTicketsSwitch(access: Access, body: unknown): Promise<TicketsAnswer> {
  await settle(setTicketsEnabled(access.guild, asBoolean(asFields(body).enabled)));
  return getTicketPanelList(access);
}

export async function createTicketPanelHere({ guild }: Access, body: unknown): Promise<TicketCreateAnswer> {
  const input = asFields(body);
  const name = asNewName(input.name);
  const channelId = asSnowflake(input.channelId);
  checkPostChannel(guild, channelId, null);
  if ((await countTicketPanels(guild.id)) >= MAX_TICKET_PANELS) throw new ApiError('limit');
  const { id } = await createTicketPanel(guild.id, channelId, name);
  return { id };
}

/** The server's panel with that ID. */
async function loadPanel(guild: Guild, panelId: string): Promise<TicketPanel> {
  const panel = await getTicketPanel(panelId);
  if (panel?.guildId !== guild.id) throw new ApiError('gone');
  return panel;
}

export async function getTicketPanelPage({ guild }: Access, panelId: string): Promise<TicketPanelAnswer> {
  const [panel, { ticketsEnabled }, customMessages] = await Promise.all([loadPanel(guild, panelId), getFeatureSwitches(guild.id), customMessagesOf(guild)]);
  const t = guildTranslate(guild);
  const settings = panelSettingsOf(panel);

  return {
    id: panel.id,
    settings: { ...settings, message: mapTexts(settings.message, mentionsToNames, guild) },
    version: panelVersionOf(panel),
    status: statusOf(guild, panel),
    types: panel.types.map((type) => ({
      id: type.id,
      name: type.name,
      emoji: type.emoji,
      description: type.description,
      mode: type.mode,
      staffRoleIds: type.staffRoleIds,
      problem: typeProblem(guild, { ...type, panel }),
    })),
    isFeatureOn: ticketsEnabled,
    customMessages,
    now: Date.now(),
    defaults: { content: defaultPanelContent(), texts: panelDefaultTexts(t), color: ThemeColors.info },
    words: { disabled: t('tickets.panel.disabled'), placeholder: t('tickets.panel.placeholder') },
    limits: { types: MAX_PANEL_TYPES, name: MAX_NAME_LENGTH },
  };
}

export async function saveTicketPanelPage(access: Access, panelId: string, body: unknown): Promise<TicketPanelAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asId(input.version);
  const { channelId, ...settings } = asTicketPanelSettings(input.settings);
  const panel = await loadPanel(guild, panelId);
  if (panelVersionOf(panel) !== version) throw new ApiError('outdated');

  // Types are only sorted here, so they're the ones it has
  if (settings.typeIds.length !== panel.types.length || panel.types.some(({ id }) => !settings.typeIds.includes(id))) throw invalid();
  checkPostChannel(guild, channelId, panel.channelId);

  const changes = { ...settings, message: await messageOf(access, settings.message, panelContentOf(panel), DiscordLimits.messageTextLength) };
  checkLength(changes.name, MAX_NAME_LENGTH);
  if (!(await saveTicketPanel(panel.id, changes, (saved) => panelVersionOf(saved) === version))) throw new ApiError('outdated');

  if (channelId !== panel.channelId) await moveTicketPanel(guild, panel.id, channelId);
  await settle(syncTicketPanelMessage(guild, panel.id));
  return getTicketPanelPage(access, panel.id);
}

export async function removeTicketPanel({ guild }: Access, panelId: string): Promise<null> {
  await deleteTicketPanel(guild, await loadPanel(guild, panelId));
  return null;
}

/** Post a panel again at the bottom of its channel. */
export async function postTicketPanelAgain(access: Access, panelId: string): Promise<TicketPanelAnswer> {
  const { guild, member } = access;
  const panel = await loadPanel(guild, panelId);
  if (takeBurst(`ticket-panel-post:${guild.id}:${member.id}`, POST_LIMIT) !== null) throw new ApiError('tooFast');
  await settle(syncTicketPanelMessage(guild, panel.id, true));
  return getTicketPanelPage(access, panel.id);
}

// Types

export async function createTicketTypeHere({ guild }: Access, panelId: string, body: unknown): Promise<TicketCreateAnswer> {
  const name = asNewName(asFields(body).name);
  const panel = await loadPanel(guild, panelId);
  if ((await countTicketTypes(panel.id)) >= MAX_PANEL_TYPES) throw new ApiError('limit');
  const { id } = await createTicketType(panel, name);
  await settle(syncTicketPanelMessage(guild, panel.id));
  return { id };
}

/** The settings as the page sends them, with everything in them checked except for whether they fit the server. */
export function asTicketTypeSettings(value: unknown): TicketTypeSettings {
  const sent = asFields(value);
  return {
    name: asFilledText(sent.name),
    emoji: orNull(asText(MAX_EMOJI_LENGTH))(sent.emoji),
    description: asOptionalText(sent.description),
    mode: asOneOf<TicketMode>(['channel', 'thread'])(sent.mode),
    categoryId: orNull(asSnowflake)(sent.categoryId),
    nameFormat: asOptionalText(sent.nameFormat),
    staffRoleIds: asUniqueList(asSnowflake, MAX_STAFF_ROLES, (id) => id)(sent.staffRoleIds),
    pingStaff: asBoolean(sent.pingStaff),
    maxOpen: asChoice(sent.maxOpen, MAX_OPEN_CHOICES),
    logChannelId: orNull(asSnowflake)(sent.logChannelId),
    message: asTypeMessage(sent.message),
    questions: asListOf(asFilledText, MAX_QUESTIONS)(sent.questions),
    autoCloseHours: orNull((hours) => asChoice(hours, AUTO_CLOSE_HOURS))(sent.autoCloseHours),
    rating: asBoolean(sent.rating),
    dmTranscript: asBoolean(sent.dmTranscript),
  };
}

/** The saved settings, with mentions as they're saved. */
const typeSettingsOf = (type: TicketTypeWithPanel): TicketTypeSettings => ({
  name: type.name,
  emoji: type.emoji,
  description: type.description,
  mode: type.mode,
  categoryId: type.categoryId,
  nameFormat: type.nameFormat,
  staffRoleIds: type.staffRoleIds,
  pingStaff: type.pingStaff,
  maxOpen: type.maxOpen,
  logChannelId: type.logChannelId,
  message: ticketContentOf(type),
  questions: type.questions,
  autoCloseHours: type.autoCloseHours,
  rating: type.rating,
  dmTranscript: type.dmTranscript,
});

const typeVersionOf = (type: TicketTypeWithPanel) => hashOf(typeSettingsOf(type));

/** The server's ticket type with that ID. */
async function loadType(guild: Guild, typeId: string): Promise<TicketTypeWithPanel> {
  const type = await getTicketType(typeId);
  if (type?.guildId !== guild.id) throw new ApiError('gone');
  return type;
}

/** The channels of some kinds where the bot is missing permissions. */
const blockedChannels = (guild: Guild, types: ChannelType[], permissions: PermissionsString[]) =>
  guild.channels.cache.filter(({ id, type }) => types.includes(type) && missingBotPermissions(guild, id, permissions).length > 0).map(({ id }) => id);

export async function getTicketTypePage({ guild, member }: Access, typeId: string): Promise<TicketTypeAnswer> {
  const [type, customMessages] = await Promise.all([loadType(guild, typeId), customMessagesOf(guild)]);
  const t = guildTranslate(guild);
  const settings = typeSettingsOf(type);
  // With all of them, so the level is looked up too
  const values = {
    ...(await placeholderValues(
      member,
      PLACEHOLDER_NAMES.map((name) => `{${name}}`),
    )),
    ticket: { number: EXAMPLE_NUMBER, type: type.name, staffRoleIds: type.staffRoleIds },
  };

  return {
    id: type.id,
    panel: { id: type.panel.id, name: type.panel.name },
    settings: { ...settings, message: mapTexts(settings.message, mentionsToNames, guild) },
    version: typeVersionOf(type),
    problems: {
      panelCategory: typeProblem(guild, { ...type, mode: 'channel', categoryId: null }),
      thread: typeProblem(guild, { ...type, mode: 'thread' }),
    },
    blockedCategories: blockedChannels(guild, [ChannelType.GuildCategory], TICKET_CHANNEL_PERMISSIONS),
    blockedLogChannels: blockedChannels(guild, POST_CHANNEL_TYPES, TICKET_LOG_PERMISSIONS),
    placeholders: Object.fromEntries([...TICKET_PLACEHOLDER_NAMES, ...PLACEHOLDER_NAMES].map((name) => [name, filledStyles(name, values, t)])),
    customMessages,
    now: values.now,
    defaults: { content: defaultTicketContent(), texts: ticketDefaultTexts(t), color: ThemeColors.info, nameFormat: t('tickets.defaults.nameFormat') },
    example: {
      number: ticketNumber(EXAMPLE_NUMBER),
      close: { label: t('tickets.buttons.close'), emoji: buttonIcon('lock') },
      claim: { label: t('tickets.buttons.claim'), emoji: buttonIcon('hand') },
    },
    choices: { maxOpen: MAX_OPEN_CHOICES, autoCloseHours: AUTO_CLOSE_HOURS },
    limits: {
      name: MAX_NAME_LENGTH,
      description: MAX_TYPE_DESCRIPTION_LENGTH,
      nameFormat: MAX_NAME_FORMAT_LENGTH,
      staffRoles: MAX_STAFF_ROLES,
      questions: MAX_QUESTIONS,
      question: DiscordLimits.modalLabelLength,
      text: ticketTextLength(0),
      answer: ANSWER_ROOM,
    },
  };
}

/** The emoji as it's saved, refusing one the bot can't use. The one that was already there stays, even if it's gone. */
function emojiOf(guild: Guild, emoji: string | null, current: string | null): string | null {
  if (emoji === null || emoji === current) return emoji;
  const parsed = parseEmoji(emoji, guild.emojis.cache.values());
  if (!parsed) throw new ApiError('emoji');
  return parsed;
}

/** Refuse a channel of another kind or where the bot is missing permissions. One that was already picked stays, as it may only be closed for a while. */
function checkChannelFor(guild: Guild, channelId: string | null, current: string | null, types: ChannelType[], permissions: PermissionsString[]) {
  if (channelId === null || channelId === current) return;
  const channel = guild.channels.cache.get(channelId);
  if (!channel || !types.includes(channel.type) || missingBotPermissions(guild, channelId, permissions).length > 0) throw new ApiError('channel');
}

export async function saveTicketTypePage(access: Access, typeId: string, body: unknown): Promise<TicketTypeAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asId(input.version);
  const settings = asTicketTypeSettings(input.settings);
  const type = await loadType(guild, typeId);
  if (typeVersionOf(type) !== version) throw new ApiError('outdated');

  checkChannelFor(guild, settings.categoryId, type.categoryId, [ChannelType.GuildCategory], TICKET_CHANNEL_PERMISSIONS);
  checkChannelFor(guild, settings.logChannelId, type.logChannelId, POST_CHANNEL_TYPES, TICKET_LOG_PERMISSIONS);
  const isUnknown = (id: string) => id === guild.id || !guild.roles.cache.has(id);
  if (settings.staffRoleIds.some((id) => isUnknown(id) && !type.staffRoleIds.includes(id))) throw invalid();

  const changes = {
    ...settings,
    emoji: emojiOf(guild, settings.emoji, type.emoji),
    message: await messageOf(access, settings.message, ticketContentOf(type), ticketTextLength(settings.questions.length)),
  };
  checkLength(changes.name, MAX_NAME_LENGTH);
  checkLength(changes.description, MAX_TYPE_DESCRIPTION_LENGTH);
  checkLength(changes.nameFormat, MAX_NAME_FORMAT_LENGTH);
  for (const question of changes.questions) checkLength(question, DiscordLimits.modalLabelLength);
  if (!(await saveTicketType(type.id, changes, (saved) => typeVersionOf(saved) === version))) throw new ApiError('outdated');

  // Its name, emoji and description are on the panel
  await settle(syncTicketPanelMessage(guild, type.panelId));
  return getTicketTypePage(access, type.id);
}

export async function removeTicketType({ guild }: Access, typeId: string): Promise<null> {
  const type = await loadType(guild, typeId);
  await deleteTicketType(type.id);
  await settle(syncTicketPanelMessage(guild, type.panelId));
  return null;
}
