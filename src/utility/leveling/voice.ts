import type { Client } from 'discord.js';

import { getVoiceLevelingConfigs } from 'database/leveling';
import { saveVoiceMinute } from 'database/levelingTracking';

import { isBlacklistedUser } from 'utility/blacklist';
import { awardXp } from 'utility/leveling/award';
import { getChannelChain } from 'utility/leveling/rewards';
import { getVoiceEarners, voiceResult } from 'utility/leveling/rules';
import { logger } from 'utility/logger';

/**
 * Give a minute's XP to everyone in voice who earns it, and note for the others why they don't. Run every minute, the same as the most
 * often a message can earn XP. The server's AFK channel never earns XP, and the leveling filters and multipliers of the voice channel and
 * its category apply.
 */
export async function runVoiceXpJob(client: Client<true>) {
  const until = new Date();
  for (const config of await getVoiceLevelingConfigs()) {
    const guild = client.guilds.cache.get(config.guildId);
    if (!guild) continue;

    for (const channel of guild.channels.cache.values()) {
      if (!channel.isVoiceBased()) continue;

      const members = [...channel.members.values()].filter((member) => !member.user.bot);
      const isDeafened = (member: (typeof members)[number]) => member.voice.deaf ?? false;
      const earners = getVoiceEarners(members.map((member) => ({ id: member.id, bot: false, deafened: isDeafened(member) })));

      for (const member of members) {
        // Still company for the others, who earn XP with them
        if (isBlacklistedUser(member.id)) continue;
        const context = { channelIds: getChannelChain(channel), roleIds: [...member.roles.cache.keys()] };
        const source = { channelId: channel.id, until };
        const result = voiceResult(config, context, {
          isAfkChannel: channel.id === guild.afkChannelId,
          deafened: isDeafened(member),
          earns: earners.includes(member.id),
        });

        // One at a time and on its own, so one that fails doesn't stop the others
        const saved: Promise<unknown> =
          result === 'counted'
            ? awardXp(member, config, context, channel, source)
            : saveVoiceMinute({ guildId: guild.id, userId: member.id, ...source, result, baseXp: 0, xp: 0 });
        await saved.catch((error: unknown) => logger.error(error, `Failed to give or note voice XP of ${member.id} in guild ${guild.id}`));
      }
    }
  }
}
