import { GuildFeature, type Guild, type GuildMember, type PartialGuildMember } from 'discord.js';

import { getJoinRoles, markJoinRolesHandled } from 'database/welcome';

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

/** Give someone who just joined their join roles, and note that joins until then are handled, so catching up leaves them alone. */
export async function handleJoin(member: GuildMember) {
  await giveJoinRoles(member);
  await markJoinRolesHandled(member.guild.id, member.joinedAt ?? new Date()).catch((error: unknown) =>
    logger.error(error, `Failed to note the join of ${member.id} in guild ${member.guild.id} as handled`),
  );
}

/**
 * Give the join roles to everyone who joined since the last join that was handled, like while the bot was offline. Members who were
 * there before aren't touched, so a join role staff took away from someone stays away.
 */
export async function catchUpOnJoins(guild: Guild, since: Date) {
  const startedAt = new Date();
  try {
    const members = await guild.members.fetch();
    for (const member of members.values()) {
      if (member.joinedAt && member.joinedAt > since) await giveJoinRoles(member);
    }
    await markJoinRolesHandled(guild.id, startedAt);
  } catch (error) {
    logger.error(error, `Failed to catch up on the members who joined guild ${guild.id}`);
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
