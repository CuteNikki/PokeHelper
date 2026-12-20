import {
  ApplicationIntegrationType,
  type ChatInputCommandInteraction,
  inlineCode,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { getTagByName, getTagNames } from 'database/tags';

import { getTagSettings, renderTagList } from 'settings/tags';

import { DiscordLimits } from 'utility/discordLimits';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';
import { askForNewTag } from 'utility/tagSetup';
import { asTagName, matchingTags, MAX_TAG_LENGTH } from 'utility/tags';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('tag-config')
    .setDescription('Save answers members post with /tag, like rules or how to join')
    .addSubcommand((cmd) => cmd.setName('create').setDescription('Create a tag with its name and text'))
    .addSubcommand((cmd) =>
      cmd
        .setName('edit')
        .setDescription('Change or delete a tag, or see them all')
        .addStringOption((option) =>
          option.setName('tag').setDescription('The tag to change. Leave it out to see them all').setAutocomplete(true).setMaxLength(MAX_TAG_LENGTH),
        ),
    ),

  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    const names = matchingTags(await getTagNames(interaction.guildId), interaction.options.getFocused());
    await interaction.respond(names.slice(0, DiscordLimits.autocompleteChoices).map((name) => ({ name, value: name })));
  },

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'create':
        return askForNewTag(interaction);
      case 'edit':
        return handleEdit(interaction);
    }
  },
});

/** Show the settings of a tag, or the list of all of them. */
async function handleEdit(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const typed = interaction.options.getString('tag');
  if (!typed) return sendResponse(interaction, await renderTagList(interaction.guild, t), { ephemeral: true });

  // What's typed doesn't have to be one of the suggestions
  const name = asTagName(typed);
  const tag = name ? await getTagByName(interaction.guildId, name) : null;
  if (!tag) return sendResponse(interaction, createResponse(t('tags.notFound', { tag: inlineCode(typed.trim()) }), 'error'), { ephemeral: true });
  return sendResponse(interaction, await getTagSettings(tag.id).render(settingsContext(interaction), t), { ephemeral: true });
}
