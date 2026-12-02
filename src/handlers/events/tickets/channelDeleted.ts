import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { closeDeletedTicket } from 'database/tickets';

import { logger } from 'utility/logger';
import { markTicketClosed } from 'utility/tickets/cache';

/** A ticket channel deleted by hand counts as closed, so it stops counting toward its opener's open tickets. */
export default new Event({
  name: Events.ChannelDelete,
  once: false,
  async execute(_client, channel) {
    if (channel.isDMBased()) return;
    markTicketClosed(channel.id);
    await closeDeletedTicket(channel.id).catch((error: unknown) => logger.error(error, `Failed to close the ticket of the deleted channel ${channel.id}`));
  },
});
