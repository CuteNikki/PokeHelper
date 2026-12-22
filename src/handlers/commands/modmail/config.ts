import { ApplicationIntegrationType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getGuildModmail } from 'database/modmail';

import { modmailSettings } from 'settings/modmail';

import { askToReset, showSettingsPanel } from 'utility/configCommand';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('modmail-config')
    .setDescription('Set up modmail, so members can write to your staff in DMs with the bot')
    .addSubcommand((cmd) => cmd.setName('settings').setDescription('Change the staff channel, who gets pinged, the greeting, closing and more'))
    .addSubcommand((cmd) => cmd.setName('reset').setDescription('Reset the modmail settings of this server')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'settings':
        return showSettingsPanel(interaction, modmailSettings);
      case 'reset':
        return askToReset(interaction, 'modmail', async () => Boolean(await getGuildModmail(interaction.guildId)));
    }
  },
});
