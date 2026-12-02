import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { forgetTicketPanelMessages } from 'database/tickets';

/** Ticket panels' messages deleted at once, like with /purge, which also deletes the bot's own messages. */
export default new Event({
  name: Events.MessageBulkDelete,
  once: false,
  async execute(_client, messages) {
    await forgetTicketPanelMessages([...messages.keys()]);
  },
});
