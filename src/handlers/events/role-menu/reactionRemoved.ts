import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleMenuReaction } from 'utility/roleMenuReactions';

/** Someone took a reaction back, which takes its role back on a reaction menu that's set to. */
export default new Event({
  name: Events.MessageReactionRemove,
  once: false,
  async execute(client, reaction, user) {
    await handleMenuReaction(client, reaction, user, false);
  },
});
