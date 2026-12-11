import {
  ApplicationCommandType,
  ApplicationIntegrationType,
  ContextMenuCommandBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { getCustomMessageByMessageId } from 'database/customMessages';

import { getTranslate } from 'utility/i18next';
import { loadEditorContext, renderEditor } from 'utility/messages/editor';
import { createResponse, sendResponse } from 'utility/response';

/** The editor of a posted custom message, from its Apps menu. */
export default new Command<ApplicationCommandType.Message>({
  data: new ContextMenuCommandBuilder()
    .setType(ApplicationCommandType.Message)
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('Edit message'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
    const t = getTranslate(interaction.locale);

    const message = await getCustomMessageByMessageId(interaction.targetId);
    if (message?.guildId !== interaction.guildId) {
      return sendResponse(interaction, createResponse(t('customMessages.notCustom'), 'error'), { ephemeral: true });
    }
    return sendResponse(interaction, renderEditor(message, await loadEditorContext(interaction.guild), t), { ephemeral: true });
  },
});
