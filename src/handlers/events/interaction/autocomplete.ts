import { Events } from 'discord.js';
import { t } from 'i18next';

import { Event } from 'classes/base/event';

import { blacklistProblem } from 'utility/blacklist';
import { getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';

export default new Event({
  name: Events.InteractionCreate,
  once: false,
  async execute(client, interaction) {
    if (!interaction.isAutocomplete()) return;
    // Nothing to pick from, the command itself says why
    if (blacklistProblem(interaction, getTranslate(interaction.locale))) return interaction.respond([]);

    const command = client.commands.get(interaction.commandName);
    if (!command || !command.options.autocomplete) return;

    try {
      await command.options.autocomplete(interaction);
    } catch (error) {
      logger.error(error, t('system.autocomplete.error', { command: interaction.commandName }));
    }
  },
});
