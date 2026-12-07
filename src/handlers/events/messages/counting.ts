import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getCountingChannelId } from 'database/counting';

import { handleCountingMessage, isPlayerMessage, runCountingTask } from 'utility/counting/game';

export default new Event({
  name: Events.MessageCreate,
  once: false,
  async execute(client, message) {
    // Only messages members typed themselves count, not bot or system messages
    if (!isPlayerMessage(message) || !message.inGuild()) return;

    // Filter out other channels before queueing, so only counting messages wait on each other
    if (message.channelId !== (await getCountingChannelId(message.guildId))) return;

    await runCountingTask(message.guildId, () => handleCountingMessage(client, message));
  },
});
