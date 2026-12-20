import { ApplicationCommandType, ApplicationIntegrationType, ContextMenuCommandBuilder, InteractionContextType } from 'discord.js';

import { Command } from 'classes/base/command';

import { buildInteractionPicker, interactionRefusal } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';
import { sendError, sendResponse } from 'utility/response';

/** Pick what to do with someone from the menu of their name, like /interact, in a select only whoever opened it sees. */
export default new Command<ApplicationCommandType.User>({
  data: new ContextMenuCommandBuilder()
    .setType(ApplicationCommandType.User)
    .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
    .setName('Interact'),

  execute(interaction) {
    const t = getTranslate(interaction.locale);
    const refusal = interactionRefusal(interaction.user, interaction.targetUser, t);
    if (refusal) return sendError(interaction, refusal);
    return sendResponse(interaction, buildInteractionPicker(interaction.targetUser, t), { ephemeral: true });
  },
});
