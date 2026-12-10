import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { restoreMenuReactions } from 'utility/roleMenuReactions';

/** All reactions of a message were taken off: on a reaction menu, the bot's go back on. */
export default new Event({
  name: Events.MessageReactionRemoveAll,
  once: false,
  async execute(client, message) {
    await restoreMenuReactions(client, message.guildId, message.id);
  },
});
