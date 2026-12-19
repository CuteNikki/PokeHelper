import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { countUsage } from 'utility/usage';

/** Members who join are counted, for the server's insights. Bots aren't members who came. */
export default new Event({
  name: Events.GuildMemberAdd,
  once: false,
  execute(_client, member) {
    if (member.user.bot) return;
    countUsage({ guildId: member.guild.id, kind: 'join', name: '' });
  },
});
