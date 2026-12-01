import type { Guild } from 'discord.js';

import { logger } from 'utility/logger';

/**
 * Load every member of servers where some aren't cached. Discord only sends some members of big servers when the bot connects,
 * and a member's changes, like a nickname, role or timeout, can only be logged when the bot knows how they were before.
 */
export async function cacheAllMembers(guilds: Iterable<Guild>) {
  for (const guild of guilds) {
    if (guild.members.cache.size >= guild.memberCount) continue;
    // One at a time, as Discord sends the members of each in chunks over the connection
    await guild.members.fetch().catch((error: unknown) => logger.warn(error, `Failed to load the members of guild ${guild.id}`));
  }
}
