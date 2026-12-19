import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleGiveawayReactionsCleared } from 'utility/giveaways/reactions';

/** All reactions of one emoji were taken off a message: on a reaction giveaway, its entries are read again, and the bot's reaction comes back. */
export default new Event({
  name: Events.MessageReactionRemoveEmoji,
  once: false,
  async execute(client, reaction) {
    await handleGiveawayReactionsCleared(client, reaction.message.guildId, reaction.message.id);
  },
});
