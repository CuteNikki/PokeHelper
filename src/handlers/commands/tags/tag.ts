import { ApplicationIntegrationType, type ChatInputCommandInteraction, inlineCode, InteractionContextType, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getFeatureSwitches } from 'database/features';
import { getTagByCommand, getTagByName, getTagNames } from 'database/tags';

import { DiscordLimits } from 'utility/discordLimits';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendResponse } from 'utility/response';
import { TAG_COMMAND } from 'utility/tagCommands';
import { asTagName, buildTag, matchingTags, MAX_TAG_LENGTH } from 'utility/tags';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setName(TAG_COMMAND)
    .setDescription('Post one of the answers saved on this server')
    .addStringOption((option) => option.setName('name').setDescription('The tag to post').setAutocomplete(true).setMaxLength(MAX_TAG_LENGTH).setRequired(true))
    .addUserOption((option) => option.setName('for').setDescription('Who it is for, who gets pinged')),

  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    if (!(await getFeatureSwitches(interaction.guildId)).tagsEnabled) return interaction.respond([]);
    const names = matchingTags(await getTagNames(interaction.guildId), interaction.options.getFocused());
    await interaction.respond(names.slice(0, DiscordLimits.autocompleteChoices).map((name) => ({ name, value: name })));
  },

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    if (!(await getFeatureSwitches(interaction.guildId)).tagsEnabled)
      return sendResponse(interaction, createResponse(t('tags.off'), 'error'), { ephemeral: true });
    const tag = await findTag(interaction);
    if (!tag) {
      const typed = interaction.options.getString('name')?.trim();
      return sendResponse(interaction, createResponse(typed ? t('tags.notFound', { tag: inlineCode(typed) }) : t('tags.gone'), 'error'), { ephemeral: true });
    }

    // Its pictures may take a moment to be drawn
    await interaction.deferReply();
    const forUser = interaction.options.getUser('for');
    return interaction.editReply(await buildTag(tag, interaction.member, interaction.channelId, forUser?.id ?? null));
  },
});

/** The tag that's asked for: by name with /tag, or the one whose own command it is. */
async function findTag(interaction: ChatInputCommandInteraction<'cached'>) {
  if (interaction.commandName !== TAG_COMMAND) return getTagByCommand(interaction.guildId, interaction.commandId);
  // What's typed doesn't have to be one of the suggestions
  const name = asTagName(interaction.options.getString('name', true));
  return name ? getTagByName(interaction.guildId, name) : null;
}
