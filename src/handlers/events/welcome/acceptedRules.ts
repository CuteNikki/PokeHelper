import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { acceptedRules, giveJoinRoles } from 'utility/welcome/joinRoles';

/** Give a member the join roles they waited for once they accept the rules, in servers with rules screening. */
export default new Event({
  name: Events.GuildMemberUpdate,
  once: false,
  async execute(_client, before, after) {
    if (acceptedRules(before, after)) await giveJoinRoles(after);
  },
});
