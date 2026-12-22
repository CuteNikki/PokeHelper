import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { removeModmailPingRole } from 'database/modmail';

import { logger } from 'utility/logger';

/** A deleted role is taken out of the ones pinged for modmail. */
export default new Event({
  name: Events.GuildRoleDelete,
  once: false,
  async execute(_client, role) {
    await removeModmailPingRole(role.guild.id, role.id).catch((error: unknown) =>
      logger.error(error, `Failed to remove the deleted role ${role.id} from the modmail pings of guild ${role.guild.id}`),
    );
  },
});
