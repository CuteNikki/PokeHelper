import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { MINUTE } from 'utility/duration';
import { logFailure } from 'utility/response';
import { scheduleJob } from 'utility/scheduler';
import { runTicketAutoCloseJob } from 'utility/tickets/autoClose';
import { loadOpenTickets } from 'utility/tickets/cache';

/** How often inactive tickets are checked, so they're warned and closed at most this late. */
const AUTO_CLOSE_INTERVAL = 5 * MINUTE;

/** Load which channels are open tickets, so their messages count as activity, then start closing inactive ones. */
export default new Event({
  name: Events.ClientReady,
  once: true,
  async execute(_, client) {
    await loadOpenTickets().catch(logFailure('Failed to load the open tickets'));
    scheduleJob('inactive tickets', AUTO_CLOSE_INTERVAL, () => runTicketAutoCloseJob(client));
  },
});
