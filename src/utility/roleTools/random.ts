import type { Guild } from 'discord.js';

import { drawWinners } from 'utility/giveaways/draw';
import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';

/** The most members picked at once, which a message has room for. */
export const MAX_PICKED = 25;

/** Pick members with a role at random, bots left out, all of them with the same chance. `@everyone` picks from the whole server. */
export function pickMembers(guild: Guild, roleId: string, count: number): { picked: string[]; candidates: number } {
  const candidates = guild.members.cache.filter((member) => !member.user.bot && member.roles.cache.has(roleId));
  return {
    picked: drawWinners(
      candidates.map((member) => ({ userId: member.id, entries: 1 })),
      count,
    ),
    candidates: candidates.size,
  };
}

/** What to draw: how many of whom, and the role they get, if any. */
interface Draw {
  fromRoleId: string;
  count: number;
  giveRoleId: string | null;
}

/** Pick random members and give them a role, if there's one to give, with who it didn't work for. All members have to be loaded. */
export async function drawMembers(guild: Guild, { fromRoleId, count, giveRoleId }: Draw, username: string) {
  const { picked, candidates } = pickMembers(guild, fromRoleId, count);
  const failed: string[] = [];
  if (giveRoleId) {
    const reason = guildTranslate(guild)('roleTools.auditReason', { user: username });
    for (const userId of picked) {
      const member = guild.members.cache.get(userId);
      // Left since being picked, so it couldn't be given
      if (!member) {
        failed.push(userId);
        continue;
      }
      if (member.roles.cache.has(giveRoleId)) continue;
      await member.roles.add(giveRoleId, reason).catch((error: unknown) => {
        logger.warn(error, `Failed to give the role ${giveRoleId} to ${userId} in guild ${guild.id}`);
        failed.push(userId);
      });
    }
  }
  return { picked, candidates, failed };
}
