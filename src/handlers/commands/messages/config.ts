import {
  ApplicationIntegrationType,
  ChannelType,
  type ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { getCustomMessages } from 'database/customMessages';

import { DiscordLimits } from 'utility/discordLimits';
import { getTranslate } from 'utility/i18next';
import { MAX_LINK_LENGTH, MAX_NAME_LENGTH } from 'utility/messages/content';
import { loadEditorContext, renderEditor, renderMessageList } from 'utility/messages/editor';
import { createAndOpen, findCustomMessage } from 'utility/messages/modals';
import { createResponse, sendResponse } from 'utility/response';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('message-config')
    .setDescription('Build messages for the bot to post, like announcements or info channels, and edit them later')
    .addSubcommand((cmd) =>
      cmd
        .setName('create')
        .setDescription('Create a message, then add its texts, pictures and buttons')
        .addStringOption((option) =>
          option
            .setName('name')
            .setDescription('What the message is called in your list of messages, only shown to admins')
            .setMaxLength(MAX_NAME_LENGTH)
            .setRequired(true),
        )
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Where it gets posted. Leave it out for a message only shown by the buttons of others')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
        )
        .addStringOption((option) =>
          option.setName('copy').setDescription("A link to a message to start from, like another bot's embed").setMaxLength(MAX_LINK_LENGTH),
        ),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('edit')
        .setDescription('Edit a message, or see them all')
        .addStringOption((option) => option.setName('message').setDescription('The message to edit. Leave it out to see them all').setAutocomplete(true)),
    ),

  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    const search = interaction.options.getFocused().toLowerCase();
    const messages = await getCustomMessages(interaction.guildId);
    const choices = messages
      .map((message) => ({ name: message.name.slice(0, DiscordLimits.optionLabelLength), value: message.id }))
      .filter((choice) => choice.name.toLowerCase().includes(search));
    await interaction.respond(choices.slice(0, DiscordLimits.autocompleteChoices));
  },

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    // Loading the editor takes a few database queries
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
    const t = getTranslate(interaction.locale);

    switch (interaction.options.getSubcommand()) {
      case 'create':
        return handleCreate(interaction, t);
      case 'edit':
        return handleEdit(interaction, t);
    }
  },
});

function handleCreate(interaction: ChatInputCommandInteraction<'cached'>, t: ReturnType<typeof getTranslate>) {
  const name = interaction.options.getString('name', true).trim();
  const channel = interaction.options.getChannel('channel', false, [ChannelType.GuildText, ChannelType.GuildAnnouncement]);
  return createAndOpen(interaction, name, channel?.id ?? null, t, interaction.options.getString('copy'));
}

async function handleEdit(interaction: ChatInputCommandInteraction<'cached'>, t: ReturnType<typeof getTranslate>) {
  const messageId = interaction.options.getString('message');
  if (!messageId) return sendResponse(interaction, await renderMessageList(interaction.guild, t), { ephemeral: true });
  // What's typed doesn't have to be one of the suggestions
  const message = await findCustomMessage(interaction.guildId, messageId);
  if (!message) return sendResponse(interaction, createResponse(t('customMessages.notFound'), 'error'), { ephemeral: true });
  return sendResponse(interaction, renderEditor(message, await loadEditorContext(interaction.guild), t), { ephemeral: true });
}
