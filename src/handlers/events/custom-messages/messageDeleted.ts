import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { forgetCustomMessagePosts } from 'database/customMessages';

/** A custom message's post deleted, like by hand, whose editor then says so, and posting it posts it again. */
export default new Event({
  name: Events.MessageDelete,
  once: false,
  async execute(_client, message) {
    if (message.guildId) await forgetCustomMessagePosts([message.id]);
  },
});
