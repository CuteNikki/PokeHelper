import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { countUsage } from 'utility/usage';

/** Members' messages are counted by channel, for the server's insights. A thread's count as its channel's, which is what's shown. */
export default new Event({
  name: Events.MessageCreate,
  once: false,
  execute(_client, message) {
    if (!message.inGuild() || message.author.bot || message.webhookId || message.system) return;
    const channelId = message.channel.isThread() ? (message.channel.parentId ?? message.channelId) : message.channelId;
    countUsage({ guildId: message.guildId, kind: 'message', name: channelId });
  },
});
