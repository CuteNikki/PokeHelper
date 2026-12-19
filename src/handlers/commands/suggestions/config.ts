import { ApplicationIntegrationType, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getGuildSuggestions } from 'database/suggestions';

import { suggestionSettings } from 'settings/suggestions';

import { askToReset, showSettingsPanel } from 'utility/configCommand';
import { getTranslate } from 'utility/i18next';
import { renderSuggestionList } from 'utility/suggestions/manage';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('suggestion-config')
    .setDescription('Set up suggestions, which members post with /suggest and vote on')
    .addSubcommand((cmd) => cmd.setName('settings').setDescription('Change the suggestion channel, threads, anonymous suggestions, staff roles and more'))
    .addSubcommand((cmd) => cmd.setName('list').setDescription("See this server's suggestions, and change their status or delete them"))
    .addSubcommand((cmd) => cmd.setName('reset').setDescription('Reset the suggestion settings of this server')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'settings':
        return showSettingsPanel(interaction, suggestionSettings);
      case 'list':
        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
        return interaction.editReply(await renderSuggestionList(interaction.guild, 'all', getTranslate(interaction.locale)));
      case 'reset':
        return askToReset(interaction, 'suggestions', async () => Boolean(await getGuildSuggestions(interaction.guildId)));
    }
  },
});
