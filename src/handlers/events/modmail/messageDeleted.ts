import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { logger } from 'utility/logger';
import { isOpenTalkThread } from 'utility/modmail/cache';
import { carryMemberDeletion, carryThreadDeletion, inOrder } from 'utility/modmail/relay';

/** A message deleted on one side is deleted on the other too. */
export default new Event({
  name: Events.MessageDelete,
  once: false,
  async execute(client, message) {
    if (message.guildId && !isOpenTalkThread(message.channelId)) return;
    const carry = () => (message.guildId ? carryThreadDeletion(client, [message.id]) : carryMemberDeletion(client, message.id));
    await inOrder(message.channelId, carry).catch((error: unknown) =>
      logger.error(error, `Failed to carry over the deletion of the modmail message ${message.id}`),
    );
  },
});
