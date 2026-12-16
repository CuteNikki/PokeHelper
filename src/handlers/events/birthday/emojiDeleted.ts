import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleDeletedBirthdayEmoji } from 'utility/birthday/message';
import { logger } from 'utility/logger';

/** A deleted emoji is taken off the buttons of the birthday announcement, which Discord wouldn't take with it anymore. */
export default new Event({
  name: Events.GuildEmojiDelete,
  once: false,
  async execute(_client, emoji) {
    await handleDeletedBirthdayEmoji(emoji.guild.id, emoji.id).catch((error: unknown) =>
      logger.error(error, `Failed to take the deleted emoji ${emoji.id} off the birthday message of guild ${emoji.guild.id}`),
    );
  },
});
