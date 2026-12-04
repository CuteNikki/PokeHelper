import { ApplicationIntegrationType, InteractionContextType, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { askForSuggestion } from 'utility/suggestions/interactions';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setName('suggest')
    .setDescription('Suggest something for the server, which everyone can vote on'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    return askForSuggestion(interaction);
  },
});
