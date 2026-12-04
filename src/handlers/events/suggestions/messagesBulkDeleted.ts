import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { deleteSuggestionsByMessages } from 'database/suggestions';

import { logger } from 'utility/logger';

/** Messages deleted at once, like with a purge, whose suggestions are forgotten like ones deleted one by one. */
export default new Event({
  name: Events.MessageBulkDelete,
  once: false,
  async execute(_client, messages, channel) {
    await deleteSuggestionsByMessages([...messages.keys()]).catch((error: unknown) =>
      logger.error(error, `Failed to forget the suggestions of messages deleted in channel ${channel.id}`),
    );
  },
});
