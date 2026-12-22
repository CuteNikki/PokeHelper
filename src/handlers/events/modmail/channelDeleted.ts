import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getOpenTalksIn } from 'database/modmail';

import { logger } from 'utility/logger';
import { closeTalk } from 'utility/modmail/talks';

/** The staff's channel takes its threads with it, which Discord doesn't report, so their conversations are closed here. */
export default new Event({
  name: Events.ChannelDelete,
  once: false,
  async execute(client, channel) {
    if (channel.isDMBased()) return;
    try {
      for (const talk of await getOpenTalksIn(channel.id)) await closeTalk(client, talk.id, client.user!.id, null);
    } catch (error) {
      logger.error(error, `Failed to close the modmail in the deleted channel ${channel.id}`);
    }
  },
});
