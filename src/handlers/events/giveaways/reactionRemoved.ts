import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleGiveawayReaction } from 'utility/giveaways/reactions';

/** Someone took a reaction back, which takes them out of a reaction giveaway on the message with its emoji. */
export default new Event({
  name: Events.MessageReactionRemove,
  once: false,
  async execute(client, reaction, user) {
    await handleGiveawayReaction(client, reaction, user, false);
  },
});
