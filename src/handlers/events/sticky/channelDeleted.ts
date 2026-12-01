import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getGuildStickies } from 'database/sticky';

import { fetchChannel } from 'utility/discord';
import { logger } from 'utility/logger';
import { removeSticky, runStickyTask } from 'utility/sticky';

/**
 * A deleted channel's sticky message goes with it, and so do the ones in its threads, like a forum's posts. Discord deletes those
 * with it without saying so for each, so the server's other stickies are checked for channels that are gone.
 */
export default new Event({
  name: Events.ChannelDelete,
  once: false,
  async execute(client, channel) {
    if (channel.isDMBased()) return;
    const remove = (channelId: string) =>
      runStickyTask(channelId, () => removeSticky(channelId)).catch((error: unknown) =>
        logger.error(error, `Failed to remove the sticky message of the deleted channel ${channelId}`),
      );
    // A forum has no sticky of its own, only its posts can
    if (channel.isTextBased()) await remove(channel.id);

    for (const sticky of await getGuildStickies(channel.guildId)) {
      // Null only when Discord says it's gone, not when it couldn't be asked
      if (sticky.channelId !== channel.id && (await fetchChannel(client, sticky.channelId)) === null) await remove(sticky.channelId);
    }
  },
});
