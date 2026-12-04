import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { loadAfkUsers } from 'utility/afk';
import { logger } from 'utility/logger';

/** Who is away is loaded once, so messages are checked without asking the database. */
export default new Event({
  name: Events.ClientReady,
  once: true,
  async execute() {
    await loadAfkUsers().catch((error: unknown) => logger.error(error, 'Failed to load who is away'));
  },
});
