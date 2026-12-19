import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleGiveawayReactionsCleared } from 'utility/giveaways/reactions';

/** All reactions of a message were taken off: on a reaction giveaway, the entries go with them, and the bot's reaction comes back. */
export default new Event({
  name: Events.MessageReactionRemoveAll,
  once: false,
  async execute(client, message) {
    await handleGiveawayReactionsCleared(client, message.guildId, message.id);
  },
});
