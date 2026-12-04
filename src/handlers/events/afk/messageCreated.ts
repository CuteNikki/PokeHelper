import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleAfkMessage } from 'utility/afk';

/** Someone away who writes is back, and someone mentioning people who are away is told so. */
export default new Event({
  name: Events.MessageCreate,
  once: false,
  async execute(_client, message) {
    if (!message.inGuild()) return;
    await handleAfkMessage(message);
  },
});
