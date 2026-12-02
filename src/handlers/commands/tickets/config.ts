import {
  ApplicationIntegrationType,
  channelMention,
  ChannelType,
  type ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { countTicketPanels, createTicketPanel, getTicketPanel, getTicketPanels } from 'database/tickets';

import { getTicketPanelSettings, MAX_NAME_LENGTH, renderTicketPanelList } from 'settings/tickets';

import { formatPermissions } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendResponse } from 'utility/response';
import { missingBotPermissions, settingsContext } from 'utility/settings';
import { MAX_TICKET_PANELS, TICKET_PANEL_PERMISSIONS } from 'utility/tickets/panel';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('ticket-config')
    .setDescription('Set up the panels members open tickets from')
    .addSubcommand((cmd) =>
      cmd
        .setName('create')
        .setDescription('Create a ticket panel')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('The channel the panel is posted in')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true),
        )
        .addStringOption((option) =>
          option
            .setName('name')
            .setDescription('What the panel is called in your list of panels, only shown to admins')
            .setMaxLength(MAX_NAME_LENGTH)
            .setRequired(true),
        ),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('settings')
        .setDescription('Change a ticket panel and its types, or see them all')
        .addStringOption((option) => option.setName('panel').setDescription('The panel to change. Leave it out to see them all').setAutocomplete(true)),
    ),

  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    const search = interaction.options.getFocused().toLowerCase();
    const choices = (await getTicketPanels(interaction.guildId))
      .map((panel) => ({ name: panel.name.slice(0, DiscordLimits.optionLabelLength), value: panel.id }))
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

/** Create a panel and show its settings, where its types are added. It's posted once it has a type. */
async function handleCreate(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const channel = interaction.options.getChannel('channel', true, [ChannelType.GuildText, ChannelType.GuildAnnouncement]);
  const error = (text: string) => sendResponse(interaction, createResponse(text, 'error'), { ephemeral: true });

  if ((await countTicketPanels(interaction.guildId)) >= MAX_TICKET_PANELS) {
    return error(t('tickets.config.maximum', { max: formatNumber(MAX_TICKET_PANELS, t) }));
  }
  // The option lists the channels the user can see, which may include ones the bot can't post in
  const missing = missingBotPermissions(interaction.guild, channel.id, TICKET_PANEL_PERMISSIONS);
  if (missing.length > 0) {
    return error(t('settings.channel.botPermissionsRefused', { channel: channelMention(channel.id), permissions: formatPermissions(missing, t) }));
  }

  const panel = await createTicketPanel(interaction.guildId, channel.id, interaction.options.getString('name', true).trim());
  return sendResponse(interaction, await getTicketPanelSettings(panel.id).render(settingsContext(interaction), t), { ephemeral: true });
}

/** Show the settings of a panel, or the list of all panels to pick one from. */
async function handleSettings(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const panelId = interaction.options.getString('panel');
  if (!panelId) return sendResponse(interaction, await renderTicketPanelList(interaction.guild, t), { ephemeral: true });

  // What's typed doesn't have to be one of the suggestions
  const panel = await getTicketPanel(panelId);
  if (panel?.guildId !== interaction.guildId) return sendResponse(interaction, createResponse(t('tickets.config.notFound'), 'error'), { ephemeral: true });
  return sendResponse(interaction, await getTicketPanelSettings(panel.id).render(settingsContext(interaction), t), { ephemeral: true });
}
