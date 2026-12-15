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
import { buildCopyModal } from 'utility/messages/modals';
import { sendResponse } from 'utility/response';

/** The editor of a posted custom message, from its Apps menu. On any other message, it offers to copy it into a new one that can be edited. */
export default new Command<ApplicationCommandType.Message>({
  data: new ContextMenuCommandBuilder()
    .setType(ApplicationCommandType.Message)
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('Edit message'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // One quick lookup before the popup, which has to be the first answer within 3 seconds
    const message = await getCustomMessageByMessageId(interaction.targetId);
    if (message?.guildId !== interaction.guildId) return interaction.showModal(buildCopyModal(interaction.targetMessage, t));
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
    return sendResponse(interaction, renderEditor(message, await loadEditorContext(interaction.guild), t), { ephemeral: true });
  },
});
