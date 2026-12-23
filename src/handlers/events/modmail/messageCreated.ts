import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getGuildModmail, getTalkByThread } from 'database/modmail';

import { logger } from 'utility/logger';
import { isOpenTalkThread } from 'utility/modmail/cache';
import { handleDirectMessage } from 'utility/modmail/direct';
import { inOrder, passToMember } from 'utility/modmail/relay';

/** Members write to the bot in DMs, and the staff in the threads. Bots don't count, which the members' own messages there are from. */
export default new Event({
  name: Events.MessageCreate,
  once: false,
  async execute(_client, message) {
    if (message.author.bot || message.system) return;
    try {
      if (!message.inGuild()) return await handleDirectMessage(message);
      if (!isOpenTalkThread(message.channelId)) return;
      await inOrder(message.channelId, async () => {
        const [talk, config] = await Promise.all([getTalkByThread(message.channelId), getGuildModmail(message.guildId)]);
        if (talk?.status === 'open') await passToMember(message.guild, talk, config, message);
      });
    } catch (error) {
      logger.error(error, `Failed to pass on the modmail message ${message.id}`);
    }
  },
});
