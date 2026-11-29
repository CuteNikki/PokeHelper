import { ApplicationCommandType, ApplicationIntegrationType, ContextMenuCommandBuilder, InteractionContextType } from 'discord.js';

import { Command } from 'classes/base/command';

import { sendInteraction } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';

/** A hug from the menu of someone's name, like /interact hug, as it's the action used most. */
export default new Command<ApplicationCommandType.User>({
  data: new ContextMenuCommandBuilder()
    .setType(ApplicationCommandType.User)
    .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
    .setName('Hug'),

  execute: (interaction) => sendInteraction(interaction, 'hug', interaction.targetUser, getTranslate(interaction.locale)),
});
