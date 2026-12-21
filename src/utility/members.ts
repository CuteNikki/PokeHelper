import type { Guild } from 'discord.js';

import { logger } from 'utility/logger';

/** Whether every member of the server is in the cache, which counting them or going by their roles needs. */
export const knowsAllMembers = (guild: Guild) => guild.members.cache.size >= guild.memberCount;

/** Members being loaded per server, so asking twice at once loads them once. */
const loading = new Map<string, Promise<boolean>>();

/**
 * Loads all of a server's members into the cache, unless they're there already, which filtering by role and counting need. Discord sends
 * them over the gateway, a thousand at a time, so even a big server takes seconds, and only the first time.
 * @returns Whether they're all there now. False when Discord didn't send them.
 */
export async function loadAllMembers(guild: Guild): Promise<boolean> {
  if (knowsAllMembers(guild)) return true;
  let load = loading.get(guild.id);
  if (!load) {
    load = guild.members
      .fetch()
      .then(() => true)
      .catch((error: unknown) => {
        logger.warn(error, `Failed to load the members of guild ${guild.id}`);
        return false;
      })
      .finally(() => loading.delete(guild.id));
    loading.set(guild.id, load);
  }
  return load;
}
