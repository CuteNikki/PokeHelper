import type { Guild, GuildMember } from 'discord.js';

import { createCase, endCase, getCase, setCaseEnd, undoCase } from 'database/moderation';

import type { ModCase } from 'generated/prisma/client';
import { fetchMember } from 'utility/discord';
import { getTranslate, type Translate } from 'utility/i18next';
import { canChangeEnd } from 'utility/moderation/end';
import {
  auditReason,
  buildCaseDm,
  caseNumber,
  fetchBanned,
  happenedAnyway,
  MODERATOR_PERMISSIONS,
  type ModerationIssue,
  moderationIssue,
  permissionIssue,
} from 'utility/moderation/run';

/** Whether a case is a temporary ban that's still on, which the bot lifts once it runs out, as long as its case is there. */
export const isRunningTempBan = (modCase: ModCase) => modCase.type === 'ban' && !modCase.endedAt && modCase.expiresAt !== null;

/**
 * Why a moderator can't change or delete a case, or null if they can: not cases about themselves, or about members whose highest role
 * isn't below theirs, like for moderating them, and only with the permission its type needs, like Ban Members for a ban. The server's
 * owner can change any.
 */
export async function caseChangeIssue(guild: Guild, moderator: GuildMember, modCase: ModCase): Promise<ModerationIssue | null> {
  if (moderator.id === guild.ownerId) return null;
  if (modCase.userId === moderator.id) return { kind: 'ownCase' };
  const notAllowed = permissionIssue(moderator, MODERATOR_PERMISSIONS[modCase.type]);
  if (notAllowed) return notAllowed;
  const member = await fetchMember(guild, modCase.userId);
  if (member === undefined) return { kind: 'memberUnknown' };
  if (member && member.roles.highest.comparePositionTo(moderator.roles.highest) >= 0) return { kind: 'aboveYou', user: member.user };
  return null;
}

/** Why a case can't be deleted, past {@link caseChangeIssue}: deleting a temporary ban that's on makes it one for good, which needs the right to ban. */
export const deleteIssue = (moderator: GuildMember, modCase: ModCase): ModerationIssue | null =>
  isRunningTempBan(modCase) ? permissionIssue(moderator, 'BanMembers') : null;

/**
 * How ending a timeout or ban right away went: it was lifted, with the case that says so, it was over already, like when it was lifted
 * while the bot was offline, so only its case ended, it can't be done, or Discord said no.
 */
export type LiftResult = { lifted: ModCase; ended: ModCase } | { alreadyOver: ModCase } | { issue: ModerationIssue } | { failed: true };

/**
 * End a running timeout or ban right away, as a case of its own. The case is made first, so the logs find it, and taken back if Discord
 * says no. Call it inside {@link oneAtATime} for the member, after {@link caseChangeIssue}.
 */
export async function liftCase(guild: Guild, moderator: GuildMember, modCase: ModCase, reason: string | null): Promise<LiftResult> {
  const type = modCase.type === 'ban' ? 'unban' : 'untimeout';

  // Asked of Discord first, as it may be over already. Then its case only ends
  let act: (audit: string) => Promise<unknown>;
  let stillOn: boolean;
  if (type === 'unban') {
    const notAllowed = permissionIssue(moderator, 'BanMembers');
    if (notAllowed) return { issue: notAllowed };
    const banned = await fetchBanned(guild, modCase.userId);
    if (banned === undefined) return { issue: { kind: 'banUnknown' } };
    stillOn = banned;
    act = (audit) => guild.members.unban(modCase.userId, audit);
  } else {
    const member = await fetchMember(guild, modCase.userId);
    if (member === undefined) return { issue: { kind: 'memberUnknown' } };
    if (!member) return { issue: { kind: 'notMember' } };
    const issue = moderationIssue(guild, moderator, member.user, member, 'untimeout');
    if (issue) return { issue };
    stillOn = member.isCommunicationDisabled();
    act = (audit) => member.timeout(null, audit);
  }
  if (!stillOn) {
    await endCase(modCase.id);
    return { alreadyOver: (await getCase(guild.id, modCase.id)) ?? { ...modCase, endedAt: new Date() } };
  }

  const lifted = await createCase({ guildId: guild.id, type, userId: modCase.userId, moderatorId: moderator.id, reason });
  try {
    await act(auditReason(moderator.user, reason));
  } catch (error) {
    if (!(await happenedAnyway(error, guild, modCase.userId, type, null))) {
      await undoCase(lifted);
      return { failed: true };
    }
  }
  // Told by DM like with /untimeout. Someone unbanned rarely shares a server with the bot to get one, like with /unban
  if (type === 'untimeout') {
    const user = await guild.client.users.fetch(modCase.userId).catch(() => null);
    await user?.send(buildCaseDm(guild, lifted, getTranslate(guild.preferredLocale))).catch(() => null);
  }
  return { lifted, ended: (await getCase(guild.id, modCase.id)) ?? { ...modCase, endedAt: lifted.createdAt } };
}

/** How changing when a timeout or ban ends went: changed, it isn't running anymore, it can't be done, or Discord said no. */
export type MoveResult = { moved: ModCase } | { notRunning: true } | { issue: ModerationIssue } | { failed: true };

/**
 * Change when a running timeout or ban ends. A timeout is changed on Discord too, which also checks the member can still be timed out
 * by whoever changes it. A ban's end is only the bot's, which lifts it then, so changing it needs the right to ban. Call it inside
 * {@link oneAtATime} for the member, after {@link caseChangeIssue}.
 * @param end The new end, or null to make a ban one for good.
 * @param t The language of the audit log entry.
 */
export async function moveCaseEnd(guild: Guild, moderator: GuildMember, modCase: ModCase, end: Date | null, t: Translate): Promise<MoveResult> {
  if (!canChangeEnd(modCase) || (modCase.type !== 'timeout' && modCase.type !== 'ban')) return { notRunning: true };
  if (modCase.type === 'ban') {
    const notAllowed = permissionIssue(moderator, 'BanMembers');
    if (notAllowed) return { issue: notAllowed };
  } else {
    if (end === null) return { notRunning: true };
    const member = await fetchMember(guild, modCase.userId);
    if (member === undefined) return { issue: { kind: 'memberUnknown' } };
    if (!member) return { issue: { kind: 'notMember' } };
    const issue = moderationIssue(guild, moderator, member.user, member, 'timeout');
    if (issue) return { issue };
    const audit = auditReason(moderator.user, t('moderation.cases.endModal.audit', { number: caseNumber(modCase, t) }));
    try {
      await member.disableCommunicationUntil(end, audit);
    } catch (error) {
      if (!(await happenedAnyway(error, guild, modCase.userId, 'timeout', end))) return { failed: true };
    }
  }
  if (!(await setCaseEnd(guild.id, modCase.id, end))) return { notRunning: true };
  return { moved: { ...modCase, expiresAt: end } };
}
