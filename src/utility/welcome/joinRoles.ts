import { GuildFeature, type Guild, type GuildMember, type PartialGuildMember } from 'discord.js';

import { getFeatureSwitches } from 'database/features';
import { getJoinRoles, markJoinRolesHandled, type JoinRoleIds } from 'database/welcome';

import { logger } from 'utility/logger';
import { canGiveRole } from 'utility/roles';

/** A member with the join roles they don't have yet. */
export interface MissingJoinRoles {
  member: GuildMember;
  roleIds: string[];
}

/** Servers the join roles are being given out in right now, so it isn't started twice at once. */
const givingToEveryone = new Set<string>();

/**
 * The join roles a member doesn't have yet: bots their own, members theirs once they've accepted the rules in servers with rules
 * screening. Roles the bot can't give are skipped, the settings panel warns about those.
 */
function missingJoinRoles(member: GuildMember, joinRoles: JoinRoleIds): string[] {
  if (!joinRoles.enabled || member.pending) return [];
  return (member.user.bot ? joinRoles.botRoleIds : joinRoles.memberRoleIds).filter(
    (roleId) => !member.roles.cache.has(roleId) && canGiveRole(member.guild, roleId),
  );
}

async function giveRoles(member: GuildMember, roleIds: string[]) {
  if (roleIds.length === 0) return;
  try {
    await member.roles.add(roleIds);
  } catch (error) {
    logger.error(error, `Failed to give the join roles to ${member.id} in guild ${member.guild.id}`);
  }
}

/** Give a member the server's join roles they don't have yet. */
export async function giveJoinRoles(member: GuildMember) {
  try {
    const [joinRoles, { welcomeEnabled }] = await Promise.all([getJoinRoles(member.guild.id), getFeatureSwitches(member.guild.id)]);
    if (welcomeEnabled) await giveRoles(member, missingJoinRoles(member, joinRoles));
  } catch (error) {
    logger.error(error, `Failed to load the join roles of guild ${member.guild.id}`);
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
    const [joinRoles, members] = await Promise.all([getJoinRoles(guild.id), guild.members.fetch()]);
    for (const member of members.values()) {
      if (member.joinedAt && member.joinedAt > since) await giveRoles(member, missingJoinRoles(member, joinRoles));
    }
    await markJoinRolesHandled(guild.id, startedAt);
  } catch (error) {
    logger.error(error, `Failed to catch up on the members who joined guild ${guild.id}`);
  }
}

/** Everyone in the server who doesn't have all their join roles yet, members who haven't accepted the rules aside. */
export async function findMissingJoinRoles(guild: Guild): Promise<MissingJoinRoles[]> {
  const [joinRoles, members] = await Promise.all([getJoinRoles(guild.id), guild.members.fetch()]);
  return members.map((member) => ({ member, roleIds: missingJoinRoles(member, joinRoles) })).filter((missing) => missing.roleIds.length > 0);
}

export const isGivingJoinRolesToEveryone = (guildId: string) => givingToEveryone.has(guildId);

/**
 * Give the join roles to everyone who doesn't have them, in the background as it can take a while in big servers. One member at a
 * time, so the rate limits aren't hit all at once. Nothing happens if it's already running in the server.
 */
export function giveJoinRolesToEveryone(guild: Guild, missing: MissingJoinRoles[]) {
  if (givingToEveryone.has(guild.id)) return;
  givingToEveryone.add(guild.id);
  void (async () => {
    try {
      for (const { member, roleIds } of missing) {
        // Members change while it runs, like staff giving or taking roles
        await giveRoles(
          member,
          roleIds.filter((roleId) => !member.roles.cache.has(roleId) && canGiveRole(guild, roleId)),
        );
      }
      logger.info(`Gave the join roles to ${missing.length} members in guild ${guild.id}`);
    } finally {
      givingToEveryone.delete(guild.id);
    }
  })();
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
