import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { countUsage } from 'utility/usage';

/** Members who leave, are kicked or banned are counted, for the server's insights. */
export default new Event({
  name: Events.GuildMemberRemove,
  once: false,
  execute(_client, member) {
    if (member.user.bot) return;
    countUsage({ guildId: member.guild.id, kind: 'leave', name: '' });
  },
});
