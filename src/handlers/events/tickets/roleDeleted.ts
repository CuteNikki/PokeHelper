import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { logger } from 'utility/logger';
import { handleDeletedTicketRole } from 'utility/tickets/cleanup';

/** A deleted role is taken out of the staff of the ticket types. */
export default new Event({
  name: Events.GuildRoleDelete,
  once: false,
  async execute(_client, role) {
    await handleDeletedTicketRole(role.guild, role.id).catch((error: unknown) =>
      logger.error(error, `Failed to remove the deleted role ${role.id} from the ticket types of guild ${role.guild.id}`),
    );
  },
});
