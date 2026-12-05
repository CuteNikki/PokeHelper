import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { loadCommandIds } from 'utility/commandMentions';
import { logger } from 'utility/logger';

/** Learns the IDs of the bot's commands, so the texts can mention them. Until then, or if it fails, they show the command as code. */
export default new Event({
  name: Events.ClientReady,
  once: true,
  async execute(_, client) {
    await loadCommandIds(client).catch((error: unknown) => logger.error(error, "Failed to fetch the commands' IDs"));
  },
});
