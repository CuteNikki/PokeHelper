import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { logger } from 'utility/logger';
import { handleEmojiLockChange } from 'utility/roleMenu';
import { handleTicketEmojiLockChange } from 'utility/tickets/cleanup';

/**
 * An emoji got locked, as the server lost the boosts it needs, or unlocked again. Role menus and ticket panels show it another way or
 * leave it out while it's locked, as Discord refuses it, so their messages are updated.
 */
export default new Event({
  name: Events.GuildEmojiUpdate,
  once: false,
  async execute(_client, before, after) {
    if (before.available === after.available) return;
    await handleEmojiLockChange(after.guild, after.id).catch((error: unknown) =>
      logger.error(error, `Failed to update the role menus of guild ${after.guild.id} for the emoji ${after.id}`),
    );
    await handleTicketEmojiLockChange(after.guild, after.id).catch((error: unknown) =>
      logger.error(error, `Failed to update the ticket panels of guild ${after.guild.id} for the emoji ${after.id}`),
    );
  },
});
