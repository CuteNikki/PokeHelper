import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { forgetTicketPanelMessages } from 'database/tickets';

/** A ticket panel's message deleted, like by hand, whose settings then say it isn't posted, instead of linking to it. */
export default new Event({
  name: Events.MessageDelete,
  once: false,
  async execute(_client, message) {
    if (message.guildId) await forgetTicketPanelMessages([message.id]);
  },
});
