import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { forgetRoleMenuMessages } from 'database/roleMenu';

/** A role menu's message deleted, like by hand, whose panel then says it isn't posted, instead of linking to it. */
export default new Event({
  name: Events.MessageDelete,
  once: false,
  async execute(_client, message) {
    if (message.guildId) await forgetRoleMenuMessages([message.id]);
  },
});
