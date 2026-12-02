import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { closeDeletedTicket } from 'database/tickets';

import { logger } from 'utility/logger';
import { markTicketClosed } from 'utility/tickets/cache';

/** A ticket thread deleted by hand counts as closed, like a deleted ticket channel. */
export default new Event({
  name: Events.ThreadDelete,
  once: false,
  async execute(_client, thread) {
    markTicketClosed(thread.id);
    await closeDeletedTicket(thread.id).catch((error: unknown) => logger.error(error, `Failed to close the ticket of the deleted thread ${thread.id}`));
  },
});
