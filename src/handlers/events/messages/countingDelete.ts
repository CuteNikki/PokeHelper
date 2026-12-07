import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getCountingChannelId } from 'database/counting';

import { handleChangedCount, runCountingTask } from 'utility/counting/game';

export default new Event({
  name: Events.MessageDelete,
  once: false,
  async execute(_, message) {
    const guildId = message.guildId;
    if (!guildId) return;

    // Filtered before queueing, so edits and deletes elsewhere, like link previews loading, don't wait behind the counting game
    if (message.channelId !== (await getCountingChannelId(guildId))) return;

    await runCountingTask(guildId, () => handleChangedCount(message, false));
  },
});
