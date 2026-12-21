import { DiscordAPIError, type Guild, RESTJSONErrorCodes } from 'discord.js';

import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { getRoleLimit, getRoleProblem, type RoleProblem } from 'utility/roles';
import { needsChange, type RoleChange } from 'utility/roleTools/targets';

/** After this many members in a row it didn't work for, it's not about them, so it stops instead of failing for everyone. */
const MAX_FAILURES_IN_A_ROW = 10;

/** Why it stopped before everyone was done: the bot can't change the role anymore, it's deleted, or Discord keeps refusing. */
export type StopReason = RoleProblem | 'missing' | 'refused';

/** A role being given to or taken from many members, one at a time in the background. Only in memory, so a restart ends it. */
export interface RoleJob {
  id: string;
  guildId: string;
  change: RoleChange;
  /** Who started it. */
  userId: string;
  /** How many members it's about, how many it got to, and how many of those have the change now or couldn't get it. */
  total: number;
  handled: number;
  changed: number;
  failed: number;
  status: 'running' | 'done' | 'cancelled' | 'stopped';
  stopReason: StopReason | null;
  /** How many messages show how far it is right now. */
  watchers: number;
  /** Resolves once it's over. Never rejects. */
  finished: Promise<void>;
  /** Whether it's over, also the change it was making when it was cancelled. */
  isSettled: boolean;
}

/** The latest job of each server. Kept once it's over, so its message can still say how it went. */
const jobs = new Map<string, RoleJob>();

/**
 * The job running in a server. There's one at a time, as they'd only slow each other down. A cancelled one counts until the change it was
 * making is done, so another can't start on the same members before it.
 */
export function getRunningJob(guildId: string): RoleJob | null {
  const job = jobs.get(guildId);
  return job && (job.status === 'running' || !job.isSettled) ? job : null;
}

/** The latest job of a server, running or over, if there was one since the bot started. */
export const getLatestJob = (guildId: string): RoleJob | null => jobs.get(guildId) ?? null;

/** A job by its ID, unless the server had another one since or the bot restarted. */
export function getJob(guildId: string, jobId: string): RoleJob | null {
  const job = jobs.get(guildId);
  return job?.id === jobId ? job : null;
}

/** Stop a job after the member it's at. What's done stays. */
export function cancelJob(job: RoleJob) {
  if (job.status === 'running') job.status = 'cancelled';
}

/** Why the bot can't make a change right now. Roles with moderator permissions aren't handed out, but can be taken away. */
export function changeProblem(guild: Guild, { action, roleId }: Pick<RoleChange, 'action' | 'roleId'>): StopReason | null {
  if (!guild.roles.cache.has(roleId)) return 'missing';
  return action === 'give' ? getRoleProblem(guild, roleId) : getRoleLimit(guild, roleId);
}

/** Start changing the members' roles. Check {@link getRunningJob} first. */
export function startJob(guild: Guild, change: RoleChange, memberIds: string[], user: { id: string; username: string }): RoleJob {
  const job: RoleJob = {
    id: crypto.randomUUID(),
    guildId: guild.id,
    change,
    userId: user.id,
    total: memberIds.length,
    handled: 0,
    changed: 0,
    failed: 0,
    status: 'running',
    stopReason: null,
    watchers: 0,
    finished: Promise.resolve(),
    isSettled: false,
  };
  jobs.set(guild.id, job);
  job.finished = run(guild, job, memberIds, guildTranslate(guild)('roleTools.auditReason', { user: user.username }))
    .catch((error: unknown) => {
      logger.error(error, `Failed to change the role ${change.roleId} of members in guild ${guild.id}`);
      job.status = 'stopped';
      job.stopReason = 'refused';
    })
    .finally(() => {
      job.isSettled = true;
    });
  return job;
}

/** One member at a time, so other things the bot does with roles in the server don't have to wait behind all of them. */
async function run(guild: Guild, job: RoleJob, memberIds: string[], reason: string) {
  const { action, roleId } = job.change;
  let failuresInARow = 0;

  for (const memberId of memberIds) {
    if (job.status !== 'running') break;
    // The role and the bot's permissions can change while it runs
    const problem = failuresInARow >= MAX_FAILURES_IN_A_ROW ? 'refused' : changeProblem(guild, job.change);
    if (problem) {
      job.status = 'stopped';
      job.stopReason = problem;
      break;
    }

    // So can the members: they leave, or staff gives or takes the role
    const member = guild.members.cache.get(memberId);
    if (member && needsChange(member, job.change)) {
      try {
        await (action === 'give' ? member.roles.add(roleId, reason) : member.roles.remove(roleId, reason));
        job.changed++;
        failuresInARow = 0;
      } catch (error) {
        // Someone who left in the meantime isn't a failure
        if (!(error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMember)) {
          job.failed++;
          failuresInARow++;
          logger.warn(error, `Failed to ${action} the role ${roleId} of ${memberId} in guild ${guild.id}`);
        }
      }
    }
    job.handled++;
  }

  if (job.status === 'running') job.status = 'done';
  logger.info(`Role job in guild ${guild.id} ${job.status}: ${action} ${roleId}, ${job.changed} of ${job.total} members, ${job.failed} failed`);
}
