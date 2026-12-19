import type { Guild, GuildMember } from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';
import { SECOND } from 'utility/duration';

/** As many members as Discord sends back for one request. */
export const FETCH_CHUNK = DiscordLimits.membersPerRequest;
/** How often a chunk of members is asked for when Discord says to wait, before giving up until the next try. */
const FETCH_TRIES = 5;

/** How long Discord said to wait before asking for members again, or null if the error isn't that. */
function retryAfter(error: unknown): number | null {
  const seconds = (error as { data?: { retry_after?: unknown } } | null)?.data?.retry_after;
  return typeof seconds === 'number' ? seconds * SECOND : null;
}

/**
 * Members of a server, from the cache or else from Discord a chunk at a time. When Discord says to slow down, that chunk is asked for
 * again after waiting, so a big giveaway isn't started over. Those who left aren't in it.
 */
export async function fetchMembers(guild: Guild, userIds: string[]): Promise<Map<string, GuildMember>> {
  const members = new Map<string, GuildMember>();
  const missing: string[] = [];
  for (const userId of userIds) {
    const cached = guild.members.cache.get(userId);
    if (cached) members.set(userId, cached);
    else missing.push(userId);
  }
  for (let start = 0; start < missing.length; start += FETCH_CHUNK) {
    const chunk = missing.slice(start, start + FETCH_CHUNK);
    for (let tried = 1; ; tried++) {
      try {
        for (const [userId, member] of await guild.members.fetch({ user: chunk })) members.set(userId, member);
        break;
      } catch (error) {
        const wait = retryAfter(error);
        if (wait === null || tried >= FETCH_TRIES) throw error;
        await Bun.sleep(wait);
      }
    }
  }
  return members;
}
