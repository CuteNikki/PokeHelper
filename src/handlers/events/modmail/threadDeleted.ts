import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getTalkByThread } from 'database/modmail';

import { logger } from 'utility/logger';
import { isOpenTalkThread } from 'utility/modmail/cache';
import { closeTalk } from 'utility/modmail/talks';

/** A conversation whose thread is deleted is closed, as nobody could answer in it anymore. */
export default new Event({
  name: Events.ThreadDelete,
  once: false,
  async execute(client, thread) {
    if (!isOpenTalkThread(thread.id)) return;
    try {
      const talk = await getTalkByThread(thread.id);
      if (talk) await closeTalk(client, talk.id, client.user!.id, null);
    } catch (error) {
      logger.error(error, `Failed to close the modmail of the deleted thread ${thread.id}`);
    }
  },
});
