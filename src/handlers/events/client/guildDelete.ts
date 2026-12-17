import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { markGuildLeft } from 'database/guild';

import { logger } from 'utility/logger';

export default new Event({
  name: Events.GuildDelete,
  once: false,
  async execute(client, guild) {
    // Unavailable means an outage, not that the bot was removed
    if (!guild.available) return;
    logger.info(`Removed from ${guild.name} (${guild.id}, ${guild.memberCount} members), now on ${client.guilds.cache.size} servers`);
    await markGuildLeft(guild.id, new Date());
  },
});
