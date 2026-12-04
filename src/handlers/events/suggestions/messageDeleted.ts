import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { deleteSuggestionByMessage } from 'database/suggestions';

import { logger } from 'utility/logger';

/** A suggestion whose post is deleted is forgotten, with its votes. */
export default new Event({
  name: Events.MessageDelete,
  once: false,
  async execute(_client, message) {
    if (!message.guildId) return;
    await deleteSuggestionByMessage(message.id).catch((error: unknown) => logger.error(error, `Failed to forget the suggestion of message ${message.id}`));
  },
});
