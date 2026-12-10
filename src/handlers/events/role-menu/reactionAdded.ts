import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleMenuReaction } from 'utility/roleMenuReactions';

/** Someone reacted, which gives them a role if it's on a reaction menu. */
export default new Event({
  name: Events.MessageReactionAdd,
  once: false,
  async execute(client, reaction, user) {
    await handleMenuReaction(client, reaction, user, true);
  },
});
