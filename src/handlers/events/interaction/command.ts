import { Events } from 'discord.js';
import { t } from 'i18next';

import { Event } from 'classes/base/event';

import { ensureGuild } from 'database/guild';
import { ensureUser } from 'database/user';

import { blacklistProblem } from 'utility/blacklist';
import { isDeveloper } from 'utility/developers';
import { getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { takeCooldown, waitMessage } from 'utility/rateLimit';
import { sendError, sendResponse } from 'utility/response';
import { usedCommand } from 'utility/tagCommands';
import { countUsage } from 'utility/usage';

export default new Event({
  name: Events.InteractionCreate,
  once: false,
  async execute(client, interaction) {
    if (!interaction.isCommand()) return;
    // Replies are in the user's language, while logs stay in English for developers
    const translate = getTranslate(interaction.locale);

    const problem = blacklistProblem(interaction, translate);
    if (problem) return sendResponse(interaction, problem, { ephemeral: true });

    const command = await usedCommand(client.commands, interaction);

    // Likely still registered after being removed
    if (!command) {
      logger.warn(t('system.command.notFound', { command: interaction.commandName }));
      return sendError(interaction, translate('system.command.outdated'));
    }

    // Developer commands are only registered in the developer server, but check anyway in case they end up elsewhere
    if (command.options.devOnly) {
      const allowed = await isDeveloper(interaction.client, interaction.user.id).catch((error: unknown) => {
        logger.error(error, t('system.command.developerCheckFailed'));
        return false;
      });
      if (!allowed) return sendError(interaction, translate('system.command.devOnly'));
    }

    if (command.options.cooldown) {
      const freeAt = takeCooldown(command.options.data.name, interaction.user.id, command.options.cooldown);
      if (freeAt !== null) return sendError(interaction, waitMessage(freeAt, translate));
    }

    // With its subcommand, like `giveaway start`, as that's what was used. A context menu is its name, like `Giveaway`. A tag's own
    // command is counted as /tag, as its name is only the server's
    const name = interaction.isChatInputCommand()
      ? [command.options.data.name, interaction.options.getSubcommandGroup(false), interaction.options.getSubcommand(false)].filter(Boolean).join(' ')
      : interaction.commandName;
    countUsage({ guildId: interaction.guildId, kind: 'command', name, userId: interaction.user.id });

    try {
      // Inside the try, so a database outage gets an error reply too
      await Promise.all([ensureUser(interaction.user.id), interaction.inGuild() ? ensureGuild(interaction.guildId) : null]);

      await command.options.execute(interaction);

      // A command that didn't respond would leave the user with "The application did not respond".
      // Most often it's a subcommand Discord still shows but the code no longer has, until the commands are registered again
      if (!interaction.replied && !interaction.deferred) {
        const subcommand = interaction.isChatInputCommand() ? interaction.options.getSubcommand(false) : null;
        const name = subcommand ? `${interaction.commandName} ${subcommand}` : interaction.commandName;
        logger.warn(t('system.command.noResponse', { command: name }));
        await sendError(interaction, translate('system.command.outdated'));
      }
    } catch (error) {
      logger.error(error, t('system.command.error', { command: interaction.commandName }));
      // Picks reply, editReply or followUp depending on how far the command got, and never throws itself
      await sendError(interaction, translate('system.command.error', { command: interaction.commandName }));
    }
  },
});
