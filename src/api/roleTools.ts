import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { asFields, asOneOf, asSnowflake, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { membersOf } from 'api/people';
import type { RoleChangeInput, RoleCountAnswer, RoleJobAnswer, RoleJobInfo, RolePickAnswer, RoleToolsAnswer } from 'api/types';

import { guildTranslate } from 'utility/i18next';
import { loadAllMembers } from 'utility/members';
import { isRoleAboveMember } from 'utility/roles';
import { cancelJob, changeProblem, getJob, getLatestJob, getRunningJob, type RoleJob } from 'utility/roleTools/job';
import { drawMembers, MAX_PICKED } from 'utility/roleTools/random';
import { changeRefusal } from 'utility/roleTools/refusal';
import { startChange } from 'utility/roleTools/start';
import { findMembers, ROLE_ACTIONS, ROLE_TARGETS, type RoleChange } from 'utility/roleTools/targets';

const MAX_JOB_ID = 64;

/** Changing members' roles needs Manage Roles, like the command, besides what the dashboard needs. */
function requireRoleManager({ member }: Access) {
  if (!member.permissions.has('ManageRoles')) throw new ApiError('notRoleManager');
}

const infoOf = (guild: Guild, job: RoleJob): RoleJobInfo => ({
  id: job.id,
  ...job.change,
  startedBy: guild.members.cache.get(job.userId)?.displayName ?? null,
  total: job.total,
  handled: job.handled,
  changed: job.changed,
  failed: job.failed,
  status: job.status,
  stopReason: job.stopReason,
});

/** The server's latest job. Whoever started it sees here how it went, so they don't get a DM about it too. */
export function getRoleJob({ guild, member }: Access): RoleJobAnswer {
  const job = getLatestJob(guild.id);
  if (job && job.status !== 'running' && job.userId === member.id) job.watchers++;
  return { job: job && infoOf(guild, job) };
}

export function getRoleTools(access: Access): RoleToolsAnswer {
  const { guild, member } = access;
  const canUse = member.permissions.has('ManageRoles');
  return {
    canUse,
    takeable: canUse
      ? guild.roles.cache
          .filter(({ id }) => changeProblem(guild, { action: 'take', roleId: id }) === null && !isRoleAboveMember(member, id))
          .map(({ id }) => id)
      : [],
    ...(canUse ? getRoleJob(access) : { job: null }),
    limits: { picked: MAX_PICKED },
  };
}

/** What the page wants changed, which makes sense, though it may not be allowed. */
export function asRoleChange(value: unknown): RoleChange {
  const sent = asFields(value);
  const change: RoleChangeInput = {
    action: asOneOf(ROLE_ACTIONS)(sent.action),
    roleId: asSnowflake(sent.roleId),
    target: asOneOf(ROLE_TARGETS)(sent.target),
    withRoleId: orNull(asSnowflake)(sent.withRoleId),
  };
  // Nobody without roles has one to take
  if ((change.target === 'role' && !change.withRoleId) || (change.target === 'none' && change.action === 'take')) throw new ApiError('invalid');
  return change;
}

/** A role someone may give or take, and the ones only looked at have to be there. */
function checkChange({ guild, member }: Access, change: Pick<RoleChange, 'action' | 'roleId'>, others: (string | null)[]) {
  if (changeRefusal(guild, change, member, guildTranslate(guild)) !== null) throw new ApiError('role');
  if (others.some((roleId) => roleId !== null && !guild.roles.cache.has(roleId))) throw new ApiError('role');
}

/** The change that was sent, allowed, with who it's about. */
async function readChange(access: Access, body: unknown) {
  requireRoleManager(access);
  const change = asRoleChange(body);
  checkChange(access, change, [change.withRoleId]);
  if (!(await loadAllMembers(access.guild))) throw new ApiError('membersNotLoaded');
  return { change, memberIds: findMembers(access.guild, change) };
}

/** How many members a change is about, to ask before it's made. */
export async function countRoleChange(access: Access, body: unknown): Promise<RoleCountAnswer> {
  return { count: (await readChange(access, body)).memberIds.length };
}

export async function startRoleChange(access: Access, body: unknown): Promise<RoleJobAnswer> {
  const { guild, member } = access;
  const { change, memberIds } = await readChange(access, body);
  // Everything was waited for, so nothing can start in between
  if (getRunningJob(guild.id)) throw new ApiError('roleJobRunning');
  // Everyone may have got it since they were counted
  if (memberIds.length === 0) throw new ApiError('nobody');
  return { job: infoOf(guild, startChange(guild, change, memberIds, member.user, guild.preferredLocale)) };
}

export function cancelRoleJob(access: Access, body: unknown): RoleJobAnswer {
  requireRoleManager(access);
  const job = getJob(access.guild.id, asText(MAX_JOB_ID)(asFields(body).jobId));
  if (job) cancelJob(job);
  return getRoleJob(access);
}

/** Pick random members, and give them a role if one was picked. Only answered, unlike in Discord, where everyone sees it. */
export async function pickRandomMembers(access: Access, body: unknown): Promise<RolePickAnswer> {
  requireRoleManager(access);
  const { guild, member } = access;
  const sent = asFields(body);
  const { count } = sent;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > MAX_PICKED) throw new ApiError('invalid');
  const fromRoleId = orNull(asSnowflake)(sent.fromRoleId);
  const giveRoleId = orNull(asSnowflake)(sent.giveRoleId);
  if (fromRoleId && !guild.roles.cache.has(fromRoleId)) throw new ApiError('role');
  if (giveRoleId) checkChange(access, { action: 'give', roleId: giveRoleId }, []);
  if (!(await loadAllMembers(guild))) throw new ApiError('membersNotLoaded');

  const { picked, candidates, failed } = await drawMembers(guild, { fromRoleId: fromRoleId ?? guild.id, count, giveRoleId }, member.user.username);
  if (picked.length === 0) throw new ApiError('nobody');
  const people = await membersOf(guild, picked);
  // In the order they were picked
  return { picked: picked.flatMap((id) => people.find((person) => person.id === id) ?? []), candidates, failed };
}
