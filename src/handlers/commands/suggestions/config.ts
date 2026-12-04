import { ApplicationIntegrationType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getGuildSuggestions } from 'database/suggestions';

import { suggestionSettings } from 'settings/suggestions';

import { askToReset, showSettingsPanel } from 'utility/configCommand';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('suggestion-config')
    .setDescription('Set up suggestions, which members post with /suggest and vote on')
    .addSubcommand((cmd) => cmd.setName('settings').setDescription('Change the suggestion channel, threads, anonymous suggestions, staff roles and more'))
    .addSubcommand((cmd) => cmd.setName('reset').setDescription('Reset the suggestion settings of this server')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'settings':
        return showSettingsPanel(interaction, suggestionSettings);
      case 'reset':
        return askToReset(interaction, 'suggestions', async () => Boolean(await getGuildSuggestions(interaction.guildId)));
    }
  },
});
