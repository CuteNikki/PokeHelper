import {
  ApplicationIntegrationType,
  channelMention,
  ChannelType,
  ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

import type { RoleMenuStyle } from 'api/types';
import { Command } from 'classes/base/command';

import { countRoleMenus, createRoleMenu, getRoleMenu, getRoleMenus } from 'database/roleMenu';

import { getRoleMenuSettings, MAX_NAME_LENGTH, renderRoleMenuList, roleMenuName } from 'settings/roleMenu';

import { formatPermissions } from 'utility/discord';
import { formatNumber } from 'utility/duration';
import { DiscordLimits } from 'utility/discordLimits';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendResponse } from 'utility/response';
import { MAX_ROLE_MENUS, menuPermissions } from 'utility/roleMenu';
import { createReactionMenuFromLink } from 'utility/roleMenuSetup';
import { missingBotPermissions, settingsContext } from 'utility/settings';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('role-menu-config')
    .setDescription('Set up the menus members pick their roles from')
    .addSubcommand((cmd) =>
      cmd
        .setName('create')
        .setDescription('Create a role menu in a channel, or with reactions on a message that is already there')
        .addStringOption((option) =>
          option
            .setName('name')
            .setDescription('What the menu is called in your list of menus, only shown to admins')
            .setMaxLength(MAX_NAME_LENGTH)
            .setRequired(true),
        )
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('The channel the bot posts the menu in')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
        )
        .addStringOption((option) =>
          option
            .setName('style')
            .setDescription('What members pick their roles with in that channel, which is buttons if left out')
            .addChoices({ name: 'Buttons', value: 'buttons' }, { name: 'Reactions', value: 'reactions' }),
        )
        .addStringOption((option) =>
          option.setName('message').setDescription('Or a link to a message, like your rules, that members react to for their roles'),
        ),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('settings')
        .setDescription('Change a role menu, or see them all')
        .addStringOption((option) => option.setName('menu').setDescription('The menu to change. Leave it out to see them all').setAutocomplete(true)),
    ),

  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const search = interaction.options.getFocused().toLowerCase();

    const menus = await getRoleMenus(interaction.guildId);
    const choices = menus
      .map((menu) => ({ name: roleMenuName(menu, interaction.guild, t).slice(0, DiscordLimits.optionLabelLength), value: menu.id }))
      .filter((choice) => choice.name.toLowerCase().includes(search));
    await interaction.respond(choices.slice(0, DiscordLimits.autocompleteChoices));
  },

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;

    switch (interaction.options.getSubcommand()) {
      case 'create':
        return handleCreate(interaction);
      case 'settings':
        return handleSettings(interaction);
    }
  },
});

/** Create a menu and show its settings, where its roles are added. It's posted, or reacted with, once it has a role. */
async function handleCreate(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  // Creating the menu and showing its panel takes a few database queries
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const name = interaction.options.getString('name', true).trim();
  const channel = interaction.options.getChannel('channel', false, [ChannelType.GuildText, ChannelType.GuildAnnouncement]);
  const style = (interaction.options.getString('style') ?? 'buttons') as RoleMenuStyle;
  const link = interaction.options.getString('message');

  if (link && !channel) {
    const result = await createReactionMenuFromLink(interaction.guild, name, link, t);
    if ('error' in result) return sendResponse(interaction, createResponse(result.error, 'error'), { ephemeral: true });
    return sendResponse(interaction, await getRoleMenuSettings(result.menu.id).render(settingsContext(interaction), t), { ephemeral: true });
  }
  // Both or neither
  if (!channel || link) return sendResponse(interaction, createResponse(t('roleMenu.create.channelOrMessage'), 'error'), { ephemeral: true });

  if ((await countRoleMenus(interaction.guildId)) >= MAX_ROLE_MENUS) {
    return sendResponse(interaction, createResponse(t('roleMenu.create.maximum', { max: formatNumber(MAX_ROLE_MENUS, t) }), 'error'), { ephemeral: true });
  }

  // The option lists the channels the user can see, which may include ones the bot can't post in
  const missing = missingBotPermissions(interaction.guild, channel.id, menuPermissions({ style, ownMessage: true }));
  if (missing.length > 0) {
    return sendResponse(
      interaction,
      createResponse(t('settings.channel.botPermissionsRefused', { channel: channelMention(channel.id), permissions: formatPermissions(missing, t) }), 'error'),
      { ephemeral: true },
    );
  }

  const menu = await createRoleMenu(interaction.guildId, name, { channelId: channel.id, style });
  return sendResponse(interaction, await getRoleMenuSettings(menu.id).render(settingsContext(interaction), t), { ephemeral: true });
}

/** Show the settings of a menu, or the list of all menus to pick one from. */
async function handleSettings(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const menuId = interaction.options.getString('menu');
  if (!menuId) return sendResponse(interaction, await renderRoleMenuList(interaction.guild, t), { ephemeral: true });

  // What's typed doesn't have to be one of the suggestions
  const menu = await getRoleMenu(menuId);
  if (menu?.guildId !== interaction.guildId) {
    return sendResponse(interaction, createResponse(t('roleMenu.notFound'), 'error'), { ephemeral: true });
  }
  return sendResponse(interaction, await getRoleMenuSettings(menu.id).render(settingsContext(interaction), t), { ephemeral: true });
}
