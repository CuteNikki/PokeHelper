import {
  ApplicationCommandType,
  ApplicationIntegrationType,
  ContextMenuCommandBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { getRoleMenuByMessageId } from 'database/roleMenu';

import { getRoleMenuSettings } from 'settings/roleMenu';

import { getTranslate } from 'utility/i18next';
import { sendResponse } from 'utility/response';
import { buildNewReactionMenuModal } from 'utility/roleMenuSetup';
import { settingsContext } from 'utility/settings';

/** A reaction menu on any message, like a rules post, from its Apps menu. On a message that already has a menu, it opens that one's settings. */
export default new Command<ApplicationCommandType.Message>({
  data: new ContextMenuCommandBuilder()
    .setType(ApplicationCommandType.Message)
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('Add role menu'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // One quick lookup before the popup, which has to be the first answer within 3 seconds
    const menu = await getRoleMenuByMessageId(interaction.targetId);
    if (menu?.guildId === interaction.guildId) {
      await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
      return sendResponse(interaction, await getRoleMenuSettings(menu.id).render(settingsContext(interaction), t), { ephemeral: true });
    }
    // The message is checked once it's named, as the bot may not be able to see it
    return interaction.showModal(buildNewReactionMenuModal(interaction.channelId, interaction.targetId, t));
  },
});
