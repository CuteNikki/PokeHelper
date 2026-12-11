import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { forgetCustomMessagePosts } from 'database/customMessages';

/** Custom messages' posts deleted at once, like with /purge, which also deletes the bot's own messages. */
export default new Event({
  name: Events.MessageBulkDelete,
  once: false,
  async execute(_client, messages) {
    await forgetCustomMessagePosts([...messages.keys()]);
  },
});
