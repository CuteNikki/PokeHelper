import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { recordTicketActivity } from 'database/tickets';

import { logger } from 'utility/logger';
import { isOpenTicketChannel } from 'utility/tickets/cache';

/** A message in an open ticket keeps it from being closed as inactive, and may be its first response. Bots, the bot itself included, don't count. */
export default new Event({
  name: Events.MessageCreate,
  once: false,
  async execute(_client, message) {
    if (!message.inGuild() || message.author.bot || !isOpenTicketChannel(message.channelId)) return;
    await recordTicketActivity(message.channelId, message.author.id, message.createdAt).catch((error: unknown) =>
      logger.error(error, `Failed to note a message in the ticket ${message.channelId}`),
    );
  },
});
