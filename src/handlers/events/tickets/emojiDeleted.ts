import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { logger } from 'utility/logger';
import { handleDeletedTicketEmoji } from 'utility/tickets/cleanup';

/** A deleted emoji is taken off the ticket types' buttons, which Discord wouldn't take with it anymore. */
export default new Event({
  name: Events.GuildEmojiDelete,
  once: false,
  async execute(_client, emoji) {
    await handleDeletedTicketEmoji(emoji.guild, emoji.id).catch((error: unknown) =>
      logger.error(error, `Failed to take the deleted emoji ${emoji.id} off the ticket types of guild ${emoji.guild.id}`),
    );
  },
});
