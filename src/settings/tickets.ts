import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  channelMention,
  ChannelType,
  ContainerBuilder,
  type Guild,
  messageLink,
  roleMention,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import type { SlotContent } from 'api/types';

import { getFeatureSwitches } from 'database/features';
import {
  getTicketPanel,
  getTicketPanels,
  getTicketType,
  updateTicketPanel,
  updateTicketType,
  type TicketPanel,
  type TicketTypeWithPanel,
} from 'database/tickets';

import { formatPermissions } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatDuration, formatNumber, HOUR } from 'utility/duration';
import { MAX_EMOJI_LENGTH, parseEmoji, usableEmoji } from 'utility/emoji';
import { buttonIcon, serverEmojis } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { HEAD_TEXT_ID, simpleText, simpleTitle, withText, withTitle } from 'utility/messages/slots';
import { messageOf, quietMessageOf, type ResponsePayload } from 'utility/response';
import { buildSwitchSection, createSettingsPanel, missingBotPermissions, type Setting, type SettingsPanel } from 'utility/settings';
import { ticketPageUrl } from 'utility/site';
import { ThemeColors } from 'utility/theme';
import { missingTicketPermissions, TICKET_CHANNEL_PERMISSIONS, TICKET_LOG_PERMISSIONS, ticketCategory } from 'utility/tickets/access';
import { panelContentOf, TICKET_TEXT_ID, ticketContentOf } from 'utility/tickets/content';
import { MAX_PANEL_TYPES, MAX_TICKET_PANELS, moveTicketPanel, syncTicketPanelMessage, TICKET_PANEL_PERMISSIONS } from 'utility/tickets/panel';

/** Each panel and each type has its own settings, with its ID after these. */
export const TICKET_PANEL_PREFIX = 'ticketpanel-';
export const TICKET_TYPE_PREFIX = 'tickettype-';

/** Custom IDs of the buttons, selects and popups around the ticket settings, like `ticketcfg:delete:<panel>`. */
export const TICKET_CONFIG_ID = {
  /** Picks a panel from the list. */
  open: 'ticketcfg:open',
  list: 'ticketcfg:list',
  /** Turns tickets on or off for the whole server. */
  toggle: 'ticketcfg:toggle',
  types: 'ticketcfg:types:',
  /** Asks for the name of a new type, in the popup after it. */
  addType: 'ticketcfg:add-type:',
  newType: 'ticketcfg:new-type:',
  /** Picks a type from a panel's list of types. */
  openType: 'ticketcfg:open-type',
  repost: 'ticketcfg:repost:',
  delete: 'ticketcfg:delete:',
  confirmDelete: 'ticketcfg:confirm-delete:',
  back: 'ticketcfg:back:',
  deleteType: 'ticketcfg:delete-type:',
  confirmDeleteType: 'ticketcfg:confirm-delete-type:',
  backType: 'ticketcfg:back-type:',
} as const;

export const MAX_NAME_LENGTH = 50;
export const MAX_TITLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 1000;
/** As long as a select option's description, where it's shown. */
export const MAX_TYPE_DESCRIPTION_LENGTH = DiscordLimits.optionLabelLength;
/** Channel and thread names can be 100 characters long, which is plenty for a format with placeholders. */
export const MAX_NAME_FORMAT_LENGTH = 50;
/** Short enough that the answers to the questions still fit in the same message. */
export const MAX_OPENING_TEXT_LENGTH = 1000;
/** The most questions asked before a ticket opens, as a popup can have 5 fields. */
export const MAX_QUESTIONS = 5;
/** The most staff roles of a type. */
export const MAX_STAFF_ROLES = 10;
const BUTTONS = 'buttons';
const SELECT = 'select';
/** Hours of inactivity after which tickets can be closed. */
export const AUTO_CLOSE_HOURS = [12, 24, 48, 72, 168];
const NEVER = 'never';
/** How many open tickets someone can have of a type. */
export const MAX_OPEN_CHOICES = [1, 2, 3, 5];

/** Where a panel is posted, or why it isn't. */
function panelStatus(panel: TicketPanel, guild: Guild, t: Translate): string {
  const channel = channelMention(panel.channelId);
  if (panel.types.length === 0) return t('tickets.config.status.noTypes', { channel });
  if (panel.messageId) return t('tickets.config.status.posted', { url: messageLink(panel.channelId, panel.messageId, guild.id) });
  if (!guild.channels.cache.has(panel.channelId)) return t('settings.warning', { warning: t('tickets.config.status.missingChannel') });
  const missing = missingBotPermissions(guild, panel.channelId, TICKET_PANEL_PERMISSIONS);
  if (missing.length > 0) {
    return t('settings.warning', { warning: t('tickets.config.status.missingPermissions', { channel, permissions: formatPermissions(missing, t) }) });
  }
  return t('settings.warning', { warning: t('tickets.config.status.notPosted', { channel }) });
}

/** Where a type's tickets open, and what keeps them from opening. */
export function typeStatus(type: TicketTypeWithPanel, guild: Guild, t: Translate): string {
  const category = ticketCategory(guild, type);
  const where =
    type.mode === 'thread'
      ? t('tickets.config.type.status.threads', { channel: channelMention(type.panel.channelId) })
      : category
        ? t('tickets.config.type.status.channels', { category: channelMention(category.id) })
        : t('tickets.config.type.status.noCategory');
  const lines = [where];
  const missing = missingTicketPermissions(guild, type);
  if (missing.length > 0)
    lines.push(t('settings.warning', { warning: t('tickets.config.type.status.missingPermissions', { permissions: formatPermissions(missing, t) }) }));
  if (type.staffRoleIds.length === 0) lines.push(t('settings.warning', { warning: t('tickets.config.type.status.noStaff') }));
  return lines.join('\n');
}

// The words of the default messages can be changed here. A message made into something else on the dashboard is changed there

const titleOf = (panel: TicketPanel) => simpleTitle(panelContentOf(panel), MAX_TITLE_LENGTH);
const descriptionOf = (panel: TicketPanel) => simpleText(panelContentOf(panel), HEAD_TEXT_ID.description, MAX_DESCRIPTION_LENGTH);
const openingTextOf = (type: TicketTypeWithPanel) => simpleText(ticketContentOf(type), TICKET_TEXT_ID.opening, MAX_OPENING_TEXT_LENGTH);
const madeInDashboard = (url: string, t: Translate) => subtext(t('settings.madeInDashboard', { url }));

async function changePanelMessage(panelId: string, change: (content: SlotContent) => SlotContent) {
  const panel = await getTicketPanel(panelId);
  if (panel) await updateTicketPanel(panelId, { message: change(panelContentOf(panel)) });
}

async function changeTypeMessage(typeId: string, change: (content: SlotContent) => SlotContent) {
  const type = await getTicketType(typeId);
  if (type) await updateTicketType(typeId, { message: change(ticketContentOf(type)) });
}

/** The settings of one panel. Every change is also made to the posted message right away. */
export function getTicketPanelSettings(panelId: string): SettingsPanel {
  return createSettingsPanel<TicketPanel>({
    id: `${TICKET_PANEL_PREFIX}${panelId}`,
    history: { area: 'tickets', item: (panel) => panel.name },
    title: (t) => t('tickets.config.title'),
    permissions: ['ManageGuild'],
    // The custom IDs carry the panel's ID, so make sure it's a panel of this server
    load: async (guildId) => {
      const panel = await getTicketPanel(panelId);
      return panel?.guildId === guildId ? panel : null;
    },
    notConfigured: (t) => t('tickets.config.notFound'),
    header: (panel, { guild }, t) => {
      if (!guild) return null;
      const isSimple = titleOf(panel) !== null && descriptionOf(panel) !== null;
      return isSimple ? panelStatus(panel, guild, t) : `${panelStatus(panel, guild, t)}\n${madeInDashboard(ticketPageUrl(guild.id, panel.id), t)}`;
    },
    footer: (panel, t) => [
      new ButtonBuilder()
        .setCustomId(`${TICKET_CONFIG_ID.types}${panel.id}`)
        .setLabel(t('tickets.config.typesButton', { count: panel.types.length }))
        .setEmoji(buttonIcon('ticket'))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${TICKET_CONFIG_ID.repost}${panel.id}`)
        .setLabel(t('tickets.config.repost'))
        .setEmoji(buttonIcon('send'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(panel.types.length === 0),
      new ButtonBuilder()
        .setCustomId(`${TICKET_CONFIG_ID.delete}${panel.id}`)
        .setLabel(t('tickets.config.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(TICKET_CONFIG_ID.list).setLabel(t('tickets.config.back')).setStyle(ButtonStyle.Secondary),
    ],
    onSaved: async ({ guild }) => {
      if (guild) await syncTicketPanelMessage(guild, panelId);
    },
    tips: (t) => t('tickets.tips.panel', { returnObjects: true }),
    settings: [
      {
        type: 'text',
        key: 'name',
        maxLength: MAX_NAME_LENGTH,
        required: true,
        label: (t) => t('tickets.config.name.label'),
        description: (t) => t('tickets.config.name.description'),
        get: (panel) => panel.name,
        set: async (_guildId, name) => {
          if (name) await updateTicketPanel(panelId, { name });
        },
      },
      {
        type: 'text',
        key: 'title',
        maxLength: MAX_TITLE_LENGTH,
        label: (t) => t('tickets.config.messageTitle.label'),
        description: (t) => t('tickets.config.messageTitle.description'),
        defaultText: (t) => t('tickets.panel.title'),
        hidden: (panel) => titleOf(panel) === null,
        get: (panel) => titleOf(panel)?.text ?? null,
        set: (_guildId, title) => changePanelMessage(panelId, (content) => withTitle(content, title)),
      },
      {
        type: 'text',
        key: 'description',
        maxLength: MAX_DESCRIPTION_LENGTH,
        paragraph: true,
        label: (t) => t('tickets.config.messageDescription.label'),
        description: (t) => t('tickets.config.messageDescription.description'),
        defaultText: (t) => t('tickets.panel.description'),
        hidden: (panel) => descriptionOf(panel) === null,
        get: (panel) => descriptionOf(panel)?.text ?? null,
        set: (_guildId, description) => changePanelMessage(panelId, (content) => withText(content, HEAD_TEXT_ID.description, description)),
      },
      {
        type: 'channel',
        key: 'channel',
        channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
        required: true,
        botPermissions: TICKET_PANEL_PERMISSIONS,
        label: (t) => t('tickets.config.channel.label'),
        description: (t) => t('tickets.config.channel.description'),
        get: (panel) => panel.channelId,
        set: async (_guildId, channelId, { guild }) => {
          if (channelId && guild) await moveTicketPanel(guild, panelId, channelId);
        },
      },
      {
        type: 'choice',
        key: 'style',
        defaultValue: BUTTONS,
        options: [
          { value: BUTTONS, label: (t) => t('tickets.config.style.buttons') },
          { value: SELECT, label: (t) => t('tickets.config.style.select') },
        ],
        label: (t) => t('tickets.config.style.label'),
        description: (t) => t('tickets.config.style.description'),
        get: (panel) => (panel.useSelect ? SELECT : BUTTONS),
        set: (_guildId, style) => updateTicketPanel(panelId, { useSelect: style === SELECT }),
      },
      {
        type: 'boolean',
        key: 'enabled',
        defaultValue: true,
        label: (t) => t('tickets.config.enabled.label'),
        description: (t) => t('tickets.config.enabled.description'),
        get: (panel) => panel.enabled,
        set: (_guildId, enabled) => updateTicketPanel(panelId, { enabled }),
      },
    ],
  });
}

/** Change the questions of a type: set one, add it after the last, or take it out with null, which moves up the ones after it. */
async function setQuestion(typeId: string, index: number, question: string | null) {
  const type = await getTicketType(typeId);
  if (!type) return;
  const questions = [...type.questions];
  if (question === null) questions.splice(index, 1);
  else if (index < questions.length) questions[index] = question;
  else questions.push(question);
  await updateTicketType(typeId, { questions: questions.slice(0, MAX_QUESTIONS) });
}

/** The question settings, of which only the filled ones and the next empty one are shown. */
function questionSettings(typeId: string): Setting<TicketTypeWithPanel>[] {
  return Array.from({ length: MAX_QUESTIONS }, (_, index) => ({
    type: 'text' as const,
    key: `question${index + 1}`,
    category: 'form',
    // A question is the label of its field in the popup
    maxLength: DiscordLimits.modalLabelLength,
    label: (t: Translate) => t('tickets.config.question.label', { number: index + 1 }),
    description: (t: Translate) => t('tickets.config.question.description'),
    placeholder: (t: Translate) => t('tickets.config.question.placeholder'),
    hidden: (type: TicketTypeWithPanel) => index > type.questions.length,
    get: (type: TicketTypeWithPanel) => type.questions[index] ?? null,
    set: (_guildId: string, question: string | null) => setQuestion(typeId, index, question),
  }));
}

/** The settings of one ticket type, split into pages. Changes to its name, emoji and description show up on its panel right away. */
export function getTicketTypeSettings(typeId: string): SettingsPanel {
  const update = (data: Parameters<typeof updateTicketType>[1]) => updateTicketType(typeId, data);

  return createSettingsPanel<TicketTypeWithPanel>({
    id: `${TICKET_TYPE_PREFIX}${typeId}`,
    history: { area: 'ticket-types', item: (type) => type.name },
    title: (t) => t('tickets.config.type.title'),
    permissions: ['ManageGuild'],
    categories: [
      { id: 'general', label: (t) => t('tickets.config.type.categories.general'), icon: 'settings' },
      { id: 'staff', label: (t) => t('tickets.config.type.categories.staff'), icon: 'shield' },
      { id: 'form', label: (t) => t('tickets.config.type.categories.form'), icon: 'file-text' },
      { id: 'closing', label: (t) => t('tickets.config.type.categories.closing'), icon: 'lock' },
    ],
    load: async (guildId) => {
      const type = await getTicketType(typeId);
      return type?.guildId === guildId ? type : null;
    },
    notConfigured: (t) => t('tickets.config.type.notFound'),
    header: (type, { guild }, t) => {
      if (!guild) return null;
      const lines = [t('tickets.config.type.of', { name: type.name, panel: type.panel.name }), typeStatus(type, guild, t)];
      if (openingTextOf(type) === null) lines.push(madeInDashboard(ticketPageUrl(guild.id, type.panelId, type.id), t));
      return lines.join('\n');
    },
    footer: (type, t) => [
      new ButtonBuilder()
        .setCustomId(`${TICKET_CONFIG_ID.deleteType}${type.id}`)
        .setLabel(t('tickets.config.type.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`${TICKET_CONFIG_ID.types}${type.panelId}`).setLabel(t('tickets.config.type.back')).setStyle(ButtonStyle.Secondary),
    ],
    onSaved: async ({ guild }) => {
      const type = await getTicketType(typeId);
      if (guild && type) await syncTicketPanelMessage(guild, type.panelId);
    },
    tips: (t) => t('tickets.tips.type', { returnObjects: true }),
    settings: [
      {
        type: 'text',
        key: 'name',
        category: 'general',
        maxLength: MAX_NAME_LENGTH,
        required: true,
        label: (t) => t('tickets.config.type.name.label'),
        description: (t) => t('tickets.config.type.name.description'),
        get: (type) => type.name,
        set: async (_guildId, name) => {
          if (name) await update({ name });
        },
      },
      {
        type: 'text',
        key: 'emoji',
        category: 'general',
        maxLength: MAX_EMOJI_LENGTH,
        label: (t) => t('tickets.config.type.emoji.label'),
        description: (t) => t('tickets.config.type.emoji.description'),
        placeholder: (t) => t('tickets.config.type.emoji.placeholder'),
        validate: (text, t, { guild }) => (parseEmoji(text, guild ? serverEmojis(guild) : []) ? null : t('tickets.config.type.emoji.invalid')),
        get: (type) => type.emoji,
        set: (_guildId, text, { guild }) => update({ emoji: text ? parseEmoji(text, guild ? serverEmojis(guild) : []) : null }),
      },
      {
        type: 'text',
        key: 'description',
        category: 'general',
        maxLength: MAX_TYPE_DESCRIPTION_LENGTH,
        label: (t) => t('tickets.config.type.description.label'),
        description: (t) => t('tickets.config.type.description.description'),
        get: (type) => type.description,
        set: (_guildId, description) => update({ description }),
      },
      {
        type: 'choice',
        key: 'mode',
        category: 'general',
        defaultValue: 'channel',
        options: [
          { value: 'channel', label: (t) => t('tickets.config.type.mode.channel') },
          { value: 'thread', label: (t) => t('tickets.config.type.mode.thread') },
        ],
        label: (t) => t('tickets.config.type.mode.label'),
        description: (t) => t('tickets.config.type.mode.description'),
        get: (type) => type.mode,
        set: (_guildId, mode) => update({ mode: mode === 'thread' ? 'thread' : 'channel' }),
      },
      {
        type: 'channel',
        key: 'category',
        category: 'general',
        channelTypes: [ChannelType.GuildCategory],
        botPermissions: TICKET_CHANNEL_PERMISSIONS,
        label: (t) => t('tickets.config.type.category.label'),
        description: (t) => t('tickets.config.type.category.description'),
        // Threads open under the panel's channel
        hidden: (type) => type.mode === 'thread',
        get: (type) => type.categoryId,
        set: (_guildId, categoryId) => update({ categoryId }),
      },
      {
        type: 'text',
        key: 'nameFormat',
        category: 'general',
        maxLength: MAX_NAME_FORMAT_LENGTH,
        label: (t) => t('tickets.config.type.nameFormat.label'),
        description: (t) => t('tickets.config.type.nameFormat.description'),
        defaultText: (t) => t('tickets.defaults.nameFormat'),
        get: (type) => type.nameFormat,
        set: (_guildId, nameFormat) => update({ nameFormat }),
      },
      {
        type: 'roles',
        key: 'staffRoles',
        category: 'staff',
        max: MAX_STAFF_ROLES,
        label: (t) => t('tickets.config.type.staffRoles.label'),
        description: (t) => t('tickets.config.type.staffRoles.description'),
        get: (type) => type.staffRoleIds,
        set: (_guildId, staffRoleIds) => update({ staffRoleIds }),
      },
      {
        type: 'boolean',
        key: 'pingStaff',
        category: 'staff',
        defaultValue: false,
        label: (t) => t('tickets.config.type.pingStaff.label'),
        description: (t) => t('tickets.config.type.pingStaff.description'),
        get: (type) => type.pingStaff,
        set: (_guildId, pingStaff) => update({ pingStaff }),
      },
      {
        type: 'choice',
        key: 'maxOpen',
        category: 'staff',
        defaultValue: '1',
        options: MAX_OPEN_CHOICES.map((count) => ({ value: String(count), label: (t: Translate) => formatNumber(count, t) })),
        label: (t) => t('tickets.config.type.maxOpen.label'),
        description: (t) => t('tickets.config.type.maxOpen.description'),
        get: (type) => String(type.maxOpen),
        set: (_guildId, maxOpen) => update({ maxOpen: Number(maxOpen) }),
      },
      {
        type: 'channel',
        key: 'logChannel',
        category: 'staff',
        channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
        botPermissions: TICKET_LOG_PERMISSIONS,
        label: (t) => t('tickets.config.type.logChannel.label'),
        description: (t) => t('tickets.config.type.logChannel.description'),
        get: (type) => type.logChannelId,
        set: (_guildId, logChannelId) => update({ logChannelId }),
      },
      {
        type: 'text',
        key: 'openingText',
        category: 'form',
        maxLength: MAX_OPENING_TEXT_LENGTH,
        paragraph: true,
        label: (t) => t('tickets.config.type.openingText.label'),
        description: (t) => t('tickets.config.type.openingText.description'),
        defaultText: (t) => t('tickets.defaults.openingText'),
        hidden: (type) => openingTextOf(type) === null,
        get: (type) => openingTextOf(type)?.text ?? null,
        set: (_guildId, openingText) => changeTypeMessage(typeId, (content) => withText(content, TICKET_TEXT_ID.opening, openingText)),
      },
      ...questionSettings(typeId),
      {
        type: 'choice',
        key: 'autoClose',
        category: 'closing',
        defaultValue: NEVER,
        options: [
          { value: NEVER, label: (t) => t('tickets.config.type.autoClose.never') },
          ...AUTO_CLOSE_HOURS.map((hours) => ({ value: String(hours), label: (t: Translate) => formatDuration(hours * HOUR, t) })),
        ],
        label: (t) => t('tickets.config.type.autoClose.label'),
        description: (t) => t('tickets.config.type.autoClose.description'),
        get: (type) => (type.autoCloseHours === null ? NEVER : String(type.autoCloseHours)),
        set: (_guildId, value) => update({ autoCloseHours: value === NEVER ? null : Number(value) }),
      },
      {
        type: 'channel',
        key: 'closedCategory',
        category: 'closing',
        channelTypes: [ChannelType.GuildCategory],
        botPermissions: TICKET_CHANNEL_PERMISSIONS,
        label: (t) => t('tickets.config.type.closedCategory.label'),
        description: (t) => t('tickets.config.type.closedCategory.description'),
        // Threads stay under the panel's channel
        hidden: (type) => type.mode === 'thread',
        get: (type) => type.closedCategoryId,
        set: (_guildId, closedCategoryId) => update({ closedCategoryId }),
      },
      {
        type: 'boolean',
        key: 'dmTranscript',
        category: 'closing',
        defaultValue: true,
        label: (t) => t('tickets.config.type.dmTranscript.label'),
        description: (t) => t('tickets.config.type.dmTranscript.description'),
        get: (type) => type.dmTranscript,
        set: (_guildId, dmTranscript) => update({ dmTranscript }),
      },
      {
        type: 'boolean',
        key: 'rating',
        category: 'closing',
        defaultValue: false,
        label: (t) => t('tickets.config.type.rating.label'),
        description: (t) => t('tickets.config.type.rating.description'),
        get: (type) => type.rating,
        set: (_guildId, rating) => update({ rating }),
      },
    ],
  });
}

/** The list of a server's panels, with the switch for all tickets and a select to open one. */
export async function renderTicketPanelList(guild: Guild, t: Translate): Promise<ResponsePayload> {
  const [panels, { ticketsEnabled }] = await Promise.all([getTicketPanels(guild.id), getFeatureSwitches(guild.id)]);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    // What panels are, as the list is where admins start
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${t('tickets.config.list.title')}\n${t('tickets.config.list.description')}`))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(
      buildSwitchSection(t('tickets.config.list.enabled.label'), t('tickets.config.list.enabled.description'), ticketsEnabled, TICKET_CONFIG_ID.toggle, t),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  if (panels.length === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('tickets.config.list.none')));
    return messageOf(container);
  }

  const lines = panels.map((panel, index) => {
    const line = t('tickets.config.list.item', {
      position: index + 1,
      name: panel.name,
      channel: channelMention(panel.channelId),
      types: t('tickets.config.list.types', { count: panel.types.length }),
    });
    return panel.enabled ? line : `${line} · ${t('tickets.config.list.off')}`;
  });
  container
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [subtext(t('tickets.config.list.count', { count: panels.length, max: formatNumber(MAX_TICKET_PANELS, t) })), ...lines].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(TICKET_CONFIG_ID.open)
          .setPlaceholder(t('tickets.config.list.placeholder'))
          .addOptions(
            panels.map((panel) =>
              new StringSelectMenuOptionBuilder()
                .setLabel(panel.name.slice(0, DiscordLimits.optionLabelLength))
                .setDescription(
                  t('tickets.config.list.optionDescription', {
                    channel: `#${guild.channels.cache.get(panel.channelId)?.name ?? '?'}`,
                    types: t('tickets.config.list.types', { count: panel.types.length }),
                  }).slice(0, DiscordLimits.optionLabelLength),
                )
                .setValue(panel.id),
            ),
          ),
      ),
    );

  // Panels are listed with their channel, which mustn't ping anyone
  return quietMessageOf(container);
}

/** The types of a panel, with a button to add one and a select to open one. */
export function renderTicketTypeList(panel: TicketPanel, guild: Guild, t: Translate): ResponsePayload {
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`${t('tickets.config.types.title', { name: panel.name })}\n${t('tickets.config.types.description')}`),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  if (panel.types.length === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('tickets.config.types.none')));
  } else {
    const lines = panel.types.map((type, index) => {
      const staff = type.staffRoleIds.length > 0 ? type.staffRoleIds.map((id) => roleMention(id)).join(', ') : t('tickets.config.types.noStaff');
      const line = t('tickets.config.types.item', {
        position: index + 1,
        name: type.emoji ? `${type.emoji} ${type.name}` : type.name,
        mode: t(`tickets.config.type.mode.${type.mode}`),
        staff,
      });
      const missing = missingTicketPermissions(guild, { ...type, panel });
      return missing.length > 0 ? `${line} ${t('settings.warning', { warning: t('tickets.config.types.missingPermissions') })}` : line;
    });
    container
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          [subtext(t('tickets.config.types.count', { count: panel.types.length, max: formatNumber(MAX_PANEL_TYPES, t) })), ...lines].join('\n'),
        ),
      )
      .addActionRowComponents(
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(TICKET_CONFIG_ID.openType)
            .setPlaceholder(t('tickets.config.types.placeholder'))
            .addOptions(
              panel.types.map((type) => {
                const option = new StringSelectMenuOptionBuilder().setLabel(type.name.slice(0, DiscordLimits.optionLabelLength)).setValue(type.id);
                const emoji = usableEmoji(type.emoji);
                return emoji ? option.setEmoji(emoji) : option;
              }),
            ),
        ),
      );
  }

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large)).addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`${TICKET_CONFIG_ID.addType}${panel.id}`)
        .setLabel(t('tickets.config.types.add'))
        .setEmoji(buttonIcon('plus'))
        .setStyle(ButtonStyle.Success)
        .setDisabled(panel.types.length >= MAX_PANEL_TYPES),
      new ButtonBuilder().setCustomId(`${TICKET_CONFIG_ID.back}${panel.id}`).setLabel(t('tickets.config.types.back')).setStyle(ButtonStyle.Secondary),
    ),
  );

  // Staff roles are listed, which mustn't ping anyone
  return quietMessageOf(container);
}
