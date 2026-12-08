import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getJoinRolesToCatchUp } from 'database/welcome';

import { logger } from 'utility/logger';
import { catchUpOnJoins } from 'utility/welcome/joinRoles';

/**
 * Give the join roles to members who joined while the bot was away: on start, and whenever a shard starts a new session, after which
 * Discord doesn't replay the joins that were missed. Resumed sessions get them replayed.
 */
export default new Event({
  name: Events.ShardReady,
  once: false,
  async execute(client, shardId) {
    // Only the servers on this shard, as the others have their own
    const guildIds = client.guilds.cache.filter((guild) => guild.shardId === shardId).map((guild) => guild.id);
    try {
      for (const { guildId, handledUntil } of await getJoinRolesToCatchUp(guildIds)) {
        const guild = client.guilds.cache.get(guildId);
        if (guild) await catchUpOnJoins(guild, handledUntil);
      }
    } catch (error) {
      logger.error(error, `Failed to catch up on join roles for shard ${shardId}`);
    }
  },
});
