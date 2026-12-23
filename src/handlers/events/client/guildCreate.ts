import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { deleteBotLook } from 'database/botLook';
import { clearGuildsLeft, ensureGuild } from 'database/guild';

import { isBlacklistedServer, leaveBlacklistedServer } from 'utility/blacklist';
import { cacheAllMembers } from 'utility/logs/members';
import { logger } from 'utility/logger';
import { restoreTagCommands } from 'utility/tagCommands';

export default new Event({
  name: Events.GuildCreate,
  once: false,
  async execute(client, guild) {
    // Only when added, not for the servers it's already on when it connects
    logger.info(`Added to ${guild.name} (${guild.id}, ${guild.memberCount} members), now on ${client.guilds.cache.size} servers`);
    // Before anything else, so its data is still deleted when it's due
    if (isBlacklistedServer(guild.id)) return leaveBlacklistedServer(guild);
    // Added back before the data was deleted, so keep it
    await clearGuildsLeft([guild.id]);
    // But not its look there, which Discord forgot when it left
    await deleteBotLook(guild.id);
    // Known from now on, so the next start doesn't take it for one added while offline
    await ensureGuild(guild.id);
    // Discord may have forgotten the commands of its tags too
    await restoreTagCommands(guild).catch((error: unknown) => logger.warn(error, `Failed to restore the tag commands of ${guild.name} (${guild.id})`));
    await cacheAllMembers([guild]);
  },
});
