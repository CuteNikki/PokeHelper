import { ApplicationCommandType, ApplicationIntegrationType, ContextMenuCommandBuilder, InteractionContextType } from 'discord.js';

import { Command } from 'classes/base/command';

import { buildReactionPicker } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';
import { sendResponse } from 'utility/response';

/** Pick how to react to a message from its menu, like /react, in a select only whoever opened it sees. */
export default new Command<ApplicationCommandType.Message>({
  data: new ContextMenuCommandBuilder()
    .setType(ApplicationCommandType.Message)
    .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
    .setName('React'),

  execute: (interaction) => sendResponse(interaction, buildReactionPicker(interaction.targetMessage, getTranslate(interaction.locale)), { ephemeral: true }),
});
