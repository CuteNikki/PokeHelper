import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { forgetStatsChannel } from 'database/statsChannels';

import { logger } from 'utility/logger';

/** A stats channel deleted in Discord is deleted from the list too, as there's nothing left to rename. */
export default new Event({
  name: Events.ChannelDelete,
  once: false,
  async execute(_, channel) {
    if (channel.isDMBased()) return;
    await forgetStatsChannel(channel.id).catch((error: unknown) => logger.error(error, `Failed to forget the deleted stats channel ${channel.id}`));
  },
});
