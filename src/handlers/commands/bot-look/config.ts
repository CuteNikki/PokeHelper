import { ApplicationIntegrationType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { botLookSettings, hasOwnLook } from 'settings/botLook';

import { getBotLook } from 'utility/botLook';
import { askToReset, showSettingsPanel } from 'utility/configCommand';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('bot-look-config')
    .setDescription('Give the bot its own avatar, banner, nickname and About Me on this server')
    .addSubcommand((cmd) => cmd.setName('settings').setDescription("Change the bot's avatar, banner, nickname and About Me on this server"))
    .addSubcommand((cmd) => cmd.setName('reset').setDescription('Put the bot back to its global look on this server')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'settings':
        return showSettingsPanel(interaction, botLookSettings);
      case 'reset':
        return askToReset(interaction, 'botLook', async () => hasOwnLook(await getBotLook(interaction.guild)));
    }
  },
});
