import { ApplicationIntegrationType, InteractionContextType, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { isReaction, REACTIONS } from 'utility/actions/actions';
import { buildReaction, sendWithGif } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';

const data = new SlashCommandBuilder()
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .setName('react')
  .setDescription('Show how you feel with a GIF');
for (const [name, description] of Object.entries(REACTIONS)) data.addSubcommand((cmd) => cmd.setName(name).setDescription(description));

/** A GIF of how someone feels, like blushing or dancing, one subcommand each. */
export default new Command({
  data,
  async execute(interaction) {
    const action = interaction.options.getSubcommand();
    // One Discord still shows but the bot no longer has is answered as outdated, as nothing is sent here
    if (!isReaction(action)) return;
    const t = getTranslate(interaction.locale);
    return sendWithGif(interaction, action, (gif) => buildReaction(interaction.user, action, gif, t));
  },
});
