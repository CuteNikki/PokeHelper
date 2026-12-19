import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  channelMention,
  ContainerBuilder,
  type Guild,
  messageLink,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import type { SlotContent } from 'api/types';

import { getFeatureSwitches } from 'database/features';
import { getRoleMenu, getRoleMenus, setRoleMenuRole, updateRoleMenu, type RoleMenu } from 'database/roleMenu';

import { formatPermissions } from 'utility/discord';
import { buttonIcon, serverEmojis } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { formatNumber } from 'utility/duration';
import { HEAD_TEXT_ID, simpleText, simpleTitle, withText, withTitle } from 'utility/messages/slots';
import { messageOf, quietMessageOf, type ResponsePayload } from 'utility/response';
import { DiscordLimits } from 'utility/discordLimits';
import { MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import {
  MAX_MENU_ROLES,
  MAX_ROLE_MENUS,
  menuPermissions,
  missingMenuReactions,
  moveRoleMenu,
  REACTION_MENU_PERMISSIONS,
  ROLE_MENU_CHANNEL_PERMISSIONS,
  syncRoleMenuMessage,
} from 'utility/roleMenu';
import { defaultDescription, roleMenuContentOf } from 'utility/roleMenuContent';
import { buildSwitchSection, createSettingsPanel, missingBotPermissions, POST_CHANNEL_TYPES, type SettingsPanel } from 'utility/settings';
import { roleMenuPageUrl } from 'utility/site';
import { ThemeColors } from 'utility/theme';

/** Each menu has its own panel, with the menu's ID after this. */
export const ROLE_MENU_PANEL_PREFIX = 'rolemenu-';
/** Custom IDs of the buttons and selects around the panels, like `rolemenu:delete:<menu>`. */
export const ROLE_MENU_CUSTOM_ID = {
  open: 'rolemenu:open',
  list: 'rolemenu:list',
  /** Turns all menus on or off at once. */
  toggle: 'rolemenu:toggle',
  repost: 'rolemenu:repost:',
  delete: 'rolemenu:delete:',
  confirmDelete: 'rolemenu:confirm-delete:',
  back: 'rolemenu:back:',
  /** Opens the popup to move a reaction menu to another message. */
  move: 'rolemenu:move:',
  /** The popups naming a new reaction menu on a message, followed by its channel and message, and moving one, followed by its ID. */
  newOnMessage: 'rolemenu:new:',
  moveTo: 'rolemenu:move-to:',
} as const;

export const MAX_NAME_LENGTH = 50;
export const MAX_TITLE_LENGTH = 100;
/** Room for rules, say. The posted menu shortens it if its roles need the room, as a message takes 4000 characters of text. */
export const MAX_DESCRIPTION_LENGTH = 3000;
/** How many roles name a menu that has no name or title. */
const ROLES_IN_NAME = 3;
const SINGLE = 'single';
const MULTIPLE = 'multiple';

// The words of the default message can be changed here. A message made into something else on the dashboard is changed there

const titleOf = (menu: RoleMenu) => simpleTitle(roleMenuContentOf(menu), MAX_TITLE_LENGTH);
const descriptionOf = (menu: RoleMenu) => simpleText(roleMenuContentOf(menu), HEAD_TEXT_ID.description, MAX_DESCRIPTION_LENGTH);

async function changeMessage(menuId: string, change: (content: SlotContent) => SlotContent) {
  const menu = await getRoleMenu(menuId);
  if (menu) await updateRoleMenu(menuId, { message: change(roleMenuContentOf(menu)) });
}

/** How a menu is called for admins: by its name, or for menus from before names, by its title or its first roles. */
export function roleMenuName(menu: RoleMenu, guild: Guild, t: Translate): string {
  if (menu.name) return menu.name;
  const title = titleOf(menu)?.text;
  if (title) return title;

  const roles = menu.roles.map((role) => guild.roles.cache.get(role.roleId)?.name).filter((name) => name !== undefined);
  if (roles.length === 0) return t('roleMenu.list.unnamed');
  const shown = roles.slice(0, ROLES_IN_NAME).join(', ');
  return roles.length > ROLES_IN_NAME ? t('roleMenu.list.moreRoles', { roles: shown, count: roles.length - ROLES_IN_NAME }) : shown;
}

/** A menu as its panel shows it: with the emoji of a reaction menu that aren't on its message, like when there was no room. */
type MenuSettings = RoleMenu & { missingReactions: string[] };

/** Whether a menu is reactions on a message that was already there, rather than on one the bot posts. */
const isElsewhere = (menu: RoleMenu) => !menu.ownMessage;
/** Whether none of a menu's texts can be changed here. */
const hasNoTexts = (menu: RoleMenu) => isElsewhere(menu) || (titleOf(menu) === null && descriptionOf(menu) === null);

/** That some reactions couldn't be added to the menu's message. */
const missingReactions = (menu: MenuSettings, url: string, t: Translate) =>
  t('settings.warning', {
    warning: t('roleMenu.settings.status.missingReactions', { emojis: menu.missingReactions.join(' '), url, max: DiscordLimits.reactionsPerMessage }),
  });

/** Which message that isn't the bot's a menu is on, or why it isn't working. */
function reactionStatus(menu: MenuSettings, guild: Guild, t: Translate): string {
  if (!menu.messageId) return t('settings.warning', { warning: t('roleMenu.settings.status.messageGone') });
  const url = messageLink(menu.channelId, menu.messageId, guild.id);
  const missing = missingBotPermissions(guild, menu.channelId, REACTION_MENU_PERMISSIONS);
  if (missing.length > 0) {
    const channel = channelMention(menu.channelId);
    return t('settings.warning', {
      warning: t('roleMenu.settings.status.missingReactionPermissions', { channel, permissions: formatPermissions(missing, t) }),
    });
  }
  if (menu.missingReactions.length > 0) return missingReactions(menu, url, t);
  return t(menu.roles.length === 0 ? 'roleMenu.settings.status.reactionsNoRoles' : 'roleMenu.settings.status.reactions', { url });
}

/**
 * Load a menu for its panel. Emoji that couldn't be added to a reaction menu's message are tried again first, so opening the panel after
 * making room on the message adds them.
 */
async function loadMenuSettings(menuId: string, guildId: string, guild: Guild | null): Promise<MenuSettings | null> {
  let menu = await getRoleMenu(menuId);
  if (menu?.guildId !== guildId) return null;
  if (!guild) return { ...menu, missingReactions: [] };

  let missingReactions = await missingMenuReactions(guild, menu);
  if (missingReactions.length > 0) {
    await syncRoleMenuMessage(guild, menu.id);
    menu = (await getRoleMenu(menuId)) ?? menu;
    missingReactions = await missingMenuReactions(guild, menu);
  }
  return { ...menu, missingReactions };
}

/** Where the menu is posted, or why it isn't. */
function status(menu: MenuSettings, guild: Guild, t: Translate): string {
  if (isElsewhere(menu)) return reactionStatus(menu, guild, t);
  const channel = channelMention(menu.channelId);
  if (menu.roles.length === 0) return t('roleMenu.settings.status.noRoles', { channel });
  if (menu.messageId) {
    const url = messageLink(menu.channelId, menu.messageId, guild.id);
    return menu.missingReactions.length > 0 ? missingReactions(menu, url, t) : t('roleMenu.settings.status.posted', { url });
  }
  if (!guild.channels.cache.has(menu.channelId)) return t('settings.warning', { warning: t('roleMenu.settings.status.missingChannel') });
  const missing = missingBotPermissions(guild, menu.channelId, menuPermissions(menu));
  if (missing.length > 0) {
    return t('settings.warning', { warning: t('roleMenu.settings.status.missingPermissions', { channel, permissions: formatPermissions(missing, t) }) });
  }
  return t('settings.warning', { warning: t('roleMenu.settings.status.notPosted', { channel }) });
}

/** The settings panel of one role menu. Every change is also made to the posted message right away. */
export function getRoleMenuSettings(menuId: string): SettingsPanel {
  return createSettingsPanel<MenuSettings>({
    id: `${ROLE_MENU_PANEL_PREFIX}${menuId}`,
    history: { area: 'role-menus', item: (menu) => menu.name },
    title: (t) => t('roleMenu.settings.title'),
    permissions: ['ManageGuild'],
    categories: [
      { id: 'roles', label: (t) => t('roleMenu.settings.categories.roles'), icon: 'drama' },
      // A message that isn't the bot's has no texts to change, and one made on the dashboard may not have these texts anymore
      { id: 'text', label: (t) => t('roleMenu.settings.categories.text'), icon: 'file-text', hidden: hasNoTexts },
      { id: 'general', label: (t) => t('roleMenu.settings.categories.general'), icon: 'settings' },
    ],
    // The panel's custom IDs carry the menu's ID, so make sure it's a menu of this server
    load: (guildId, { guild }) => loadMenuSettings(menuId, guildId, guild),
    notConfigured: (t) => t('roleMenu.notFound'),
    // Role menus are server settings, so there's always a server
    header: (menu, { guild }, t) => {
      if (!guild) return null;
      const isSimple = isElsewhere(menu) || (titleOf(menu) !== null && descriptionOf(menu) !== null);
      if (isSimple) return status(menu, guild, t);
      return `${status(menu, guild, t)}\n${subtext(t('settings.madeInDashboard', { url: roleMenuPageUrl(guild.id, menu.id) }))}`;
    },
    footer: (menu, t) => [
      isElsewhere(menu)
        ? new ButtonBuilder()
            .setCustomId(`${ROLE_MENU_CUSTOM_ID.move}${menu.id}`)
            .setLabel(t('roleMenu.settings.move'))
            .setEmoji(buttonIcon('link'))
            .setStyle(ButtonStyle.Secondary)
        : new ButtonBuilder()
            .setCustomId(`${ROLE_MENU_CUSTOM_ID.repost}${menu.id}`)
            .setLabel(t('roleMenu.settings.repost'))
            .setEmoji(buttonIcon('send'))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(menu.roles.length === 0),
      new ButtonBuilder()
        .setCustomId(`${ROLE_MENU_CUSTOM_ID.delete}${menu.id}`)
        .setLabel(t('roleMenu.settings.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(ROLE_MENU_CUSTOM_ID.list).setLabel(t('roleMenu.settings.back')).setStyle(ButtonStyle.Secondary),
    ],
    onSaved: async ({ guild }) => {
      if (guild) await syncRoleMenuMessage(guild, menuId);
    },
    tips: (t) => t('roleMenu.tips', { returnObjects: true }),
    settings: [
      {
        type: 'textEntries',
        key: 'roles',
        category: 'roles',
        target: 'role',
        assignable: true,
        max: MAX_MENU_ROLES,
        label: (t) => t('roleMenu.settings.roles.label'),
        description: (t) => t('roleMenu.settings.roles.description'),
        formatValue: (emoji: string) => emoji,
        formatEntry: (role, emoji) => `${emoji} ${role}`,
        input: {
          label: (t) => t('roleMenu.settings.roles.input'),
          placeholder: (t) => t('roleMenu.settings.roles.placeholder'),
          maxLength: MAX_EMOJI_LENGTH,
          parse: (input, guild) => parseEmoji(input, serverEmojis(guild)),
          invalid: (t) => t('roleMenu.settings.roles.invalid'),
        },
        get: (menu) => menu.roles.map((role) => ({ targetId: role.roleId, value: role.emoji })),
        set: (_guildId, roleId, emoji) => setRoleMenuRole(menuId, roleId, emoji),
      },
      {
        type: 'text',
        key: 'title',
        category: 'text',
        hidden: (menu) => isElsewhere(menu) || titleOf(menu) === null,
        maxLength: MAX_TITLE_LENGTH,
        label: (t) => t('roleMenu.settings.messageTitle.label'),
        description: (t) => t('roleMenu.settings.messageTitle.description'),
        defaultText: (t) => t('roleMenu.message.title'),
        get: (menu) => titleOf(menu)?.text ?? null,
        set: (_guildId, title) => changeMessage(menuId, (content) => withTitle(content, title)),
      },
      {
        type: 'text',
        key: 'description',
        category: 'text',
        hidden: (menu) => isElsewhere(menu) || descriptionOf(menu) === null,
        maxLength: MAX_DESCRIPTION_LENGTH,
        paragraph: true,
        label: (t) => t('roleMenu.settings.messageDescription.label'),
        description: (t) => t('roleMenu.settings.messageDescription.description'),
        defaultText: (t, menu) => defaultDescription(menu.style, t),
        get: (menu) => descriptionOf(menu)?.text ?? null,
        set: (_guildId, description) => changeMessage(menuId, (content) => withText(content, HEAD_TEXT_ID.description, description)),
      },
      {
        type: 'text',
        key: 'name',
        category: 'general',
        maxLength: MAX_NAME_LENGTH,
        label: (t) => t('roleMenu.settings.name.label'),
        description: (t) => t('roleMenu.settings.name.description'),
        get: (menu) => menu.name,
        set: (_guildId, name) => updateRoleMenu(menuId, { name }),
      },
      {
        type: 'channel',
        key: 'channel',
        category: 'general',
        // A menu on someone's message moves with the button under the settings, to a message rather than a channel
        hidden: isElsewhere,
        channelTypes: POST_CHANNEL_TYPES,
        required: true,
        botPermissions: ROLE_MENU_CHANNEL_PERMISSIONS,
        label: (t) => t('roleMenu.settings.channel.label'),
        description: (t) => t('roleMenu.settings.channel.description'),
        get: (menu) => menu.channelId,
        set: async (_guildId, channelId, { guild }) => {
          if (channelId && guild) await moveRoleMenu(guild, menuId, channelId);
        },
      },
      {
        type: 'choice',
        key: 'mode',
        category: 'general',
        defaultValue: MULTIPLE,
        options: [
          { value: MULTIPLE, label: (t) => t('choice.multiple') },
          { value: SINGLE, label: (t) => t('choice.single') },
        ],
        label: (t) => t('roleMenu.settings.mode.label'),
        description: (t) => t('roleMenu.settings.mode.description'),
        get: (menu) => (menu.singleChoice ? SINGLE : MULTIPLE),
        set: (_guildId, mode) => updateRoleMenu(menuId, { singleChoice: mode === SINGLE }),
      },
      {
        type: 'boolean',
        key: 'removeOnUnreact',
        category: 'general',
        defaultValue: true,
        hidden: (menu) => menu.style !== 'reactions',
        label: (t) => t('roleMenu.settings.removeOnUnreact.label'),
        description: (t) => t('roleMenu.settings.removeOnUnreact.description'),
        get: (menu) => menu.removeOnUnreact,
        set: (_guildId, removeOnUnreact) => updateRoleMenu(menuId, { removeOnUnreact }),
      },
      {
        type: 'boolean',
        key: 'enabled',
        category: 'general',
        defaultValue: true,
        label: (t) => t('roleMenu.settings.enabled.label'),
        description: (t) => t('roleMenu.settings.enabled.description'),
        get: (menu) => menu.enabled,
        set: (_guildId, enabled) => updateRoleMenu(menuId, { enabled }),
      },
      {
        type: 'roles',
        key: 'requiredRoles',
        category: 'general',
        max: MAX_MENU_ROLES,
        label: (t) => t('roleMenu.settings.requiredRoles.label'),
        description: (t) => t('roleMenu.settings.requiredRoles.description'),
        get: (menu) => menu.requiredRoleIds,
        set: (_guildId, requiredRoleIds) => updateRoleMenu(menuId, { requiredRoleIds }),
      },
    ],
  });
}

/** The list of a server's role menus, with a select to open one. */
export async function renderRoleMenuList(guild: Guild, t: Translate): Promise<ResponsePayload> {
  const [menus, { roleMenusEnabled }] = await Promise.all([getRoleMenus(guild.id), getFeatureSwitches(guild.id)]);
  // The switch for all menus at once, above the list, as each menu has its own too
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('roleMenu.list.title')))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(
      buildSwitchSection(t('roleMenu.list.enabled.label'), t('roleMenu.list.enabled.description'), roleMenusEnabled, ROLE_MENU_CUSTOM_ID.toggle, t),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  if (menus.length === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('roleMenu.list.none')));
    return messageOf(container);
  }

  const lines = menus.map((menu, index) =>
    t(isElsewhere(menu) ? 'roleMenu.list.itemReactions' : 'roleMenu.list.item', {
      position: index + 1,
      name: roleMenuName(menu, guild, t),
      channel: channelMention(menu.channelId),
      roles: t('roleMenu.list.roles', { count: menu.roles.length }),
    }),
  );
  container
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [subtext(t('roleMenu.list.count', { count: menus.length, max: formatNumber(MAX_ROLE_MENUS, t) })), ...lines].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(ROLE_MENU_CUSTOM_ID.open)
          .setPlaceholder(t('roleMenu.list.placeholder'))
          .addOptions(
            menus.map((menu) =>
              new StringSelectMenuOptionBuilder()
                .setLabel(roleMenuName(menu, guild, t).slice(0, DiscordLimits.optionLabelLength))
                .setDescription(
                  t(isElsewhere(menu) ? 'roleMenu.list.optionDescriptionReactions' : 'roleMenu.list.optionDescription', {
                    channel: `#${guild.channels.cache.get(menu.channelId)?.name ?? '?'}`,
                    roles: t('roleMenu.list.roles', { count: menu.roles.length }),
                  }).slice(0, DiscordLimits.optionLabelLength),
                )
                .setValue(menu.id),
            ),
          ),
      ),
    );

  // Menus are listed with their channel, which mustn't ping anyone
  return quietMessageOf(container);
}
