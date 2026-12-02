import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { sendWelcomeMessage } from 'utility/welcome/message';

/** Welcome someone who joined, if the server has welcome messages set up. */
export default new Event({
  name: Events.GuildMemberAdd,
  once: false,
  execute: (_client, member) => sendWelcomeMessage(member, 'welcome'),
});
