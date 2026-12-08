import { ApplicationIntegrationType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { hasWelcomeConfig } from 'database/welcome';

import { welcomeSettings } from 'settings/welcome';

import { askToReset, showSettingsPanel } from 'utility/configCommand';
import { runWelcomeTest } from 'utility/welcome/preview';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('welcome-config')
    .setDescription('Set up the messages posted when members join and leave, and roles for new members')
    .addSubcommand((cmd) => cmd.setName('settings').setDescription('Change the welcome and leave messages, and the roles new members get'))
    .addSubcommand((cmd) =>
      cmd
        .setName('test')
        .setDescription('Post a welcome or leave message in its channel, with you as the member, without pinging anyone')
        .addStringOption((option) =>
          option
            .setName('message')
            .setDescription('Which message to post')
            .setRequired(true)
            .addChoices({ name: 'Welcome', value: 'welcome' }, { name: 'Leave', value: 'leave' }),
        ),
    )
    .addSubcommand((cmd) => cmd.setName('reset').setDescription('Reset the welcome and leave settings of this server')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'settings':
        return showSettingsPanel(interaction, welcomeSettings);
      case 'test':
        return runWelcomeTest(interaction, interaction.options.getString('message', true) === 'leave' ? 'leave' : 'welcome');
      case 'reset':
        return askToReset(interaction, 'welcome', () => hasWelcomeConfig(interaction.guildId));
    }
  },
});
