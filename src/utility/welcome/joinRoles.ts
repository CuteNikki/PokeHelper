import { GuildFeature, type GuildMember, type PartialGuildMember } from 'discord.js';

import { getJoinRoles } from 'database/welcome';

import { logger } from 'utility/logger';
import { canGiveRole } from 'utility/roles';

/**
 * Give someone who joined the server's join roles: bots their own, members theirs once they've accepted the rules in servers with rules
 * screening. Roles they have or the bot can't give are skipped, the settings panel warns about those.
 */
export async function giveJoinRoles(member: GuildMember) {
  if (member.pending) return;
  try {
    const joinRoles = await getJoinRoles(member.guild.id);
    if (!joinRoles.enabled) return;
    const roleIds = (member.user.bot ? joinRoles.botRoleIds : joinRoles.memberRoleIds).filter(
      (roleId) => !member.roles.cache.has(roleId) && canGiveRole(member.guild, roleId),
    );
    if (roleIds.length > 0) await member.roles.add(roleIds);
  } catch (error) {
    logger.error(error, `Failed to give the join roles to ${member.id} in guild ${member.guild.id}`);
  }
}

/**
 * Whether a member just accepted the rules. Without the member from before, like after a restart, they count as having just accepted
 * if the server screens new members and they have no roles yet, as members who were there before mostly have some.
 */
export function acceptedRules(before: GuildMember | PartialGuildMember, after: GuildMember): boolean {
  if (after.pending) return false;
  if (!before.partial) return before.pending === true;
  // Only @everyone
  return after.guild.features.includes(GuildFeature.MemberVerificationGateEnabled) && after.roles.cache.size === 1;
}
