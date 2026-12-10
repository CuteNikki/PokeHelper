import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { restoreMenuReactions } from 'utility/roleMenuReactions';

/** All reactions of one emoji were taken off a message: on a reaction menu, the bot's goes back on if it's a role's. */
export default new Event({
  name: Events.MessageReactionRemoveEmoji,
  once: false,
  async execute(client, reaction) {
    await restoreMenuReactions(client, reaction.message.guildId, reaction.message.id);
  },
});
