import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { cacheAllMembers } from 'utility/logs/members';

/** Load the members of the shard's servers whenever it starts a new session, so changes to members who weren't sent can be logged. */
export default new Event({
  name: Events.ShardReady,
  once: false,
  async execute(client, shardId) {
    await cacheAllMembers(client.guilds.cache.filter((guild) => guild.shardId === shardId).values());
  },
});
