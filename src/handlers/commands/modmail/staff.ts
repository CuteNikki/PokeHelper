import { ApplicationIntegrationType, InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { askToWrite, changeBlock, closeByCommand, showBlocks } from 'utility/modmail/interactions';
import { MAX_CLOSE_REASON_LENGTH } from 'utility/tickets/actions';

/** For whoever can see the staff's channel, which is checked when it's used. The permission only decides who the command is shown to at first. */
export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setName('modmail-staff')
    .setDescription('Write to members with modmail, close conversations and block members')
    .addSubcommand((cmd) =>
      cmd
        .setName('write')
        .setDescription('Write to a member in their DMs')
        .addUserOption((option) => option.setName('user').setDescription('Who to write to').setRequired(true)),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('close')
        .setDescription('Close the conversation of the thread you use it in')
        .addStringOption((option) =>
          option.setName('reason').setDescription('Why it is closed, which the member sees too').setMaxLength(MAX_CLOSE_REASON_LENGTH),
        ),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('block')
        .setDescription('Keep a member from writing to you')
        .addUserOption((option) => option.setName('user').setDescription('Who to block').setRequired(true)),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('unblock')
        .setDescription('Let a blocked member write to you again')
        .addUserOption((option) => option.setName('user').setDescription('Who to unblock').setRequired(true)),
    )
    .addSubcommand((cmd) => cmd.setName('blocked').setDescription('See who is blocked')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'write':
        return askToWrite(interaction, interaction.options.getUser('user', true));
      case 'close':
        return closeByCommand(interaction);
      case 'block':
        return changeBlock(interaction, interaction.options.getUser('user', true), true);
      case 'unblock':
        return changeBlock(interaction, interaction.options.getUser('user', true), false);
      case 'blocked':
        return showBlocks(interaction);
    }
  },
});
