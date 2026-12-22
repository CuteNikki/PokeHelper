import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { MINUTE } from 'utility/duration';
import { runModmailAutoCloseJob } from 'utility/modmail/autoClose';
import { loadOpenTalks } from 'utility/modmail/cache';
import { logFailure } from 'utility/response';
import { scheduleJob } from 'utility/scheduler';

/** How often inactive conversations are checked, so they're warned and closed at most this late. */
const AUTO_CLOSE_INTERVAL = 5 * MINUTE;

/** Load which threads are open conversations, so their messages are passed on, then start closing inactive ones. */
export default new Event({
  name: Events.ClientReady,
  once: true,
  async execute(_, client) {
    await loadOpenTalks().catch(logFailure('Failed to load the open modmail conversations'));
    scheduleJob('inactive modmail', AUTO_CLOSE_INTERVAL, () => runModmailAutoCloseJob(client));
  },
});
