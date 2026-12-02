import { ApplicationIntegrationType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getGuildWelcome } from 'database/welcome';

import { welcomeSettings } from 'settings/welcome';

import { askToReset, showSettingsPanel } from 'utility/configCommand';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('welcome-config')
    .setDescription('Set up the messages posted when members join and leave')
    .addSubcommand((cmd) => cmd.setName('settings').setDescription('Change the channels, texts and looks of welcome and leave messages'))
    .addSubcommand((cmd) => cmd.setName('reset').setDescription('Reset the welcome and leave settings of this server')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'settings':
        return showSettingsPanel(interaction, welcomeSettings);
      case 'reset':
        return askToReset(interaction, 'welcome', async () => Boolean(await getGuildWelcome(interaction.guildId)));
    }
  },
});
