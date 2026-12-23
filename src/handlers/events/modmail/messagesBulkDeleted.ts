import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { logger } from 'utility/logger';
import { isOpenTalkThread } from 'utility/modmail/cache';
import { carryThreadDeletion, inOrder } from 'utility/modmail/relay';

/** Messages deleted at once in a thread, like with a purge, are deleted for the member like ones deleted one by one. */
export default new Event({
  name: Events.MessageBulkDelete,
  once: false,
  async execute(client, messages, channel) {
    if (!isOpenTalkThread(channel.id)) return;
    await inOrder(channel.id, () => carryThreadDeletion(client, [...messages.keys()])).catch((error: unknown) =>
      logger.error(error, `Failed to carry over the messages deleted in the modmail thread ${channel.id}`),
    );
  },
});
