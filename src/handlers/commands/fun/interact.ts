import { ApplicationIntegrationType, InteractionContextType, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { INTERACTIONS, isInteraction } from 'utility/actions/actions';
import { sendInteraction } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';

const data = new SlashCommandBuilder()
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .setName('interact')
  .setDescription('Do something with someone with a GIF, like hug or poke them');
for (const [name, description] of Object.entries(INTERACTIONS)) {
  data.addSubcommand((cmd) =>
    cmd
      .setName(name)
      .setDescription(description)
      .addUserOption((option) => option.setName('user').setDescription('Who with').setRequired(true)),
  );
}

/** A GIF of doing something with someone, like hugging them, one subcommand each. Pings them. */
export default new Command({
  data,
  async execute(interaction) {
    const action = interaction.options.getSubcommand();
    // One Discord still shows but the bot no longer has is answered as outdated, as nothing is sent here
    if (!isInteraction(action)) return;
    return sendInteraction(interaction, action, interaction.options.getUser('user', true), getTranslate(interaction.locale));
  },
});
