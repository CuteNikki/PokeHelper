import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { removeSuggestionStaffRole } from 'database/suggestions';

import { logger } from 'utility/logger';

/** A deleted role is taken out of the suggestion staff roles. */
export default new Event({
  name: Events.GuildRoleDelete,
  once: false,
  async execute(_client, role) {
    await removeSuggestionStaffRole(role.guild.id, role.id).catch((error: unknown) =>
      logger.error(error, `Failed to remove the deleted role ${role.id} from the suggestion staff of guild ${role.guild.id}`),
    );
  },
});
