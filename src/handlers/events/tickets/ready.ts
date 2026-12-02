import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { logFailure } from 'utility/response';
import { loadOpenTickets } from 'utility/tickets/cache';

/** Load which channels are open tickets, so their messages count as activity. */
export default new Event({
  name: Events.ClientReady,
  once: true,
  async execute() {
    await loadOpenTickets().catch(logFailure('Failed to load the open tickets'));
  },
});
