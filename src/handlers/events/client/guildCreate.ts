import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { deleteBotLook } from 'database/botLook';
import { clearGuildsLeft, ensureGuild } from 'database/guild';

import { cacheAllMembers } from 'utility/logs/members';
import { logger } from 'utility/logger';

export default new Event({
  name: Events.GuildCreate,
  once: false,
  async execute(client, guild) {
    // Only when added, not for the servers it's already on when it connects
    logger.info(`Added to ${guild.name} (${guild.id}, ${guild.memberCount} members), now on ${client.guilds.cache.size} servers`);
    // Added back before the data was deleted, so keep it
    await clearGuildsLeft([guild.id]);
    // But not its look there, which Discord forgot when it left
    await deleteBotLook(guild.id);
    // Known from now on, so the next start doesn't take it for one added while offline
    await ensureGuild(guild.id);
    await cacheAllMembers([guild]);
  },
});
