import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { sendWelcomeMessage } from 'utility/welcome/message';

/** Say goodbye to someone who left, or was kicked or banned, if the server has leave messages set up. */
export default new Event({
  name: Events.GuildMemberRemove,
  once: false,
  execute: (_client, member) => sendWelcomeMessage(member, 'leave'),
});
