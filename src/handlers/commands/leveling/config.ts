import { ApplicationIntegrationType, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getGuildLevelingConfiguration } from 'database/leveling';

import { levelingSettings } from 'settings/leveling';
import { renderRoundList } from 'settings/levelingRounds';

import { askToReset, showSettingsPanel } from 'utility/configCommand';
import { getTranslate } from 'utility/i18next';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('leveling-config')
    .setDescription('Set up and configure leveling')
    .addSubcommand((cmd) => cmd.setName('settings').setDescription('Change the leveling settings, rewards and multipliers'))
    .addSubcommand((cmd) => cmd.setName('rounds').setDescription('See, add and change the leaderboards that start over, like the weekly one'))
    .addSubcommand((cmd) => cmd.setName('reset').setDescription('Reset the leveling settings, rewards, multipliers and rounds')),
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;

    switch (interaction.options.getSubcommand()) {
      case 'settings':
        return showSettingsPanel(interaction, levelingSettings);
      case 'rounds':
        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
        return interaction.editReply(await renderRoundList(interaction.guild, getTranslate(interaction.locale)));
      case 'reset':
        return askToReset(interaction, 'leveling', async () => Boolean(await getGuildLevelingConfiguration(interaction.guildId)));
    }
  },
});
