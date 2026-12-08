import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { giveJoinRoles } from 'utility/welcome/joinRoles';

/** Give someone who joined the server's join roles, unless they still have to accept the rules. */
export default new Event({
  name: Events.GuildMemberAdd,
  once: false,
  execute: (_client, member) => giveJoinRoles(member),
});
