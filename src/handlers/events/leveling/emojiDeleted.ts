import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleDeletedLevelingEmoji } from 'utility/leveling/messages';
import { logger } from 'utility/logger';

/** A deleted emoji is taken off the buttons of the announcements, which Discord wouldn't take with it anymore. */
export default new Event({
  name: Events.GuildEmojiDelete,
  once: false,
  async execute(_client, emoji) {
    await handleDeletedLevelingEmoji(emoji.guild.id, emoji.id).catch((error: unknown) =>
      logger.error(error, `Failed to take the deleted emoji ${emoji.id} off the leveling messages of guild ${emoji.guild.id}`),
    );
  },
});
