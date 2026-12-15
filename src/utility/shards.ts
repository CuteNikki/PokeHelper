import { type Client, ShardClientUtil } from 'discord.js';

/**
 * Which process does what when the bot runs as several, each with some of its shards. Discord puts every server on one shard, so work
 * for a server belongs to the process with that shard, and the others leave it alone. Run as one process, everything is its own.
 */

/** Whether a server is on one of this process's shards, also while the server isn't loaded or the bot isn't on it anymore. */
export const ownsGuild = (client: Client, guildId: string): boolean =>
  client.ws.shards.has(ShardClientUtil.shardIdForGuildId(guildId, client.options.shardCount ?? 1));

/** Whether work that belongs to no server is this process's: the one with the first shard, where Discord also sends DMs. */
export const ownsGlobalWork = (client: Client): boolean => client.ws.shards.has(0);
