import type { Guild } from 'discord.js';

import { drawWinners } from 'utility/giveaways/draw';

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
