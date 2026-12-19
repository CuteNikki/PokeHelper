import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { asFields, asOneOf, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { membersOf } from 'api/people';
import type { CaseAnswer, CaseIssue, CaseListAnswer, CaseLiftAnswer, CaseSummary } from 'api/types';

import { CASE_TYPES, deleteCase, getCase, getRelatedCases, listServerCases, setCaseReason } from 'database/moderation';

import type { ModCase } from 'generated/prisma/client';
import { getTranslate } from 'utility/i18next';
import { caseChangeIssue, deleteIssue, isRunningTempBan, liftCase, moveCaseEnd } from 'utility/moderation/caseActions';
import { canChangeEnd } from 'utility/moderation/end';
import { MAX_BAN_DAYS, MAX_REASON_LENGTH, MAX_TIMEOUT_DAYS, type ModerationIssue, oneAtATime } from 'utility/moderation/run';
import { clampPage } from 'utility/pagination';
import { DAY } from 'utility/duration';

/** How many cases a page of the list shows. */
const LIST_PAGE_SIZE = 20;
/** How many members a search by name looks for. */
const SEARCH_LIMIT = 25;
const SNOWFLAKE = /^\d{17,20}$/;

const asType = asOneOf(CASE_TYPES);

/** Cases are only for those who can moderate members, like /cases, whoever else can open the dashboard. */
function requireModerator({ member }: Access) {
  if (!member.permissions.has('ModerateMembers')) throw new ApiError('notModerator');
}

const summaryOf = (modCase: ModCase): CaseSummary => ({
  id: modCase.id,
  number: modCase.number,
  type: modCase.type,
  userId: modCase.userId,
  moderatorId: modCase.moderatorId,
  reason: modCase.reason,
  createdAt: modCase.createdAt.getTime(),
  expiresAt: modCase.expiresAt?.getTime() ?? null,
  endedAt: modCase.endedAt?.getTime() ?? null,
});

/** An issue for the page, which knows who a case is about, so it needs no user. */
const issueOf = (issue: ModerationIssue | null): CaseIssue | null => {
  if (!issue) return null;
  return 'permission' in issue ? { kind: issue.kind, permission: issue.permission } : { kind: issue.kind };
};

/** Who a search is about: someone's ID, or the members whose names have the text, and others the bot saw lately, like those who left. */
async function searchPeople(guild: Guild, search: string): Promise<string[] | null> {
  if (!search) return null;
  if (SNOWFLAKE.test(search)) return [search];
  const text = search.toLowerCase();
  const members = await guild.members.search({ query: search, limit: SEARCH_LIMIT }).catch(() => null);
  if (!members) throw new ApiError('unavailable');
  const seen = guild.client.users.cache.filter((user) => [user.username, user.globalName ?? ''].some((name) => name.toLowerCase().includes(text)));
  return [...new Set([...members.keys(), ...seen.keys()])];
}

/** A page of the server's cases, newest first, of one type or all, about someone or everyone. Pages count from 1 here, like on the page. */
export async function getCaseList(access: Access, type: string | null, search: string | null, requestedPage: string | null): Promise<CaseListAnswer> {
  requireModerator(access);
  const filter = type ? asType(type) : null;
  const text = (search ?? '').trim().slice(0, 100);
  const userIds = await searchPeople(access.guild, text);
  const first = userIds?.length === 0 ? null : await listServerCases(access.guild.id, filter, userIds, 0, 0);
  const counts = first?.counts ?? (Object.fromEntries(CASE_TYPES.map((each) => [each, 0])) as CaseListAnswer['counts']);
  const total = filter ? counts[filter] : Object.values(counts).reduce((sum, count) => sum + count, 0);
  const { page, pages } = clampPage(Number(requestedPage ?? 1) - 1, total, LIST_PAGE_SIZE);
  const { cases } = total > 0 ? await listServerCases(access.guild.id, filter, userIds, page * LIST_PAGE_SIZE, LIST_PAGE_SIZE) : { cases: [] };
  return {
    cases: cases.map(summaryOf),
    type: filter,
    search: text,
    counts,
    total,
    page: page + 1,
    pages,
    types: CASE_TYPES,
    people: await membersOf(
      access.guild,
      cases.flatMap((modCase) => [modCase.userId, ...(modCase.moderatorId ? [modCase.moderatorId] : [])]),
    ),
  };
}

async function load(guildId: string, caseId: string) {
  const modCase = await getCase(guildId, caseId);
  if (!modCase) throw new ApiError('notFound');
  return modCase;
}

async function answerOf({ guild, member }: Access, modCase: ModCase): Promise<CaseAnswer> {
  const [related, changeIssue] = await Promise.all([getRelatedCases(modCase), caseChangeIssue(guild, member, modCase)]);
  const ids = [modCase, ...related].flatMap((each) => [each.userId, ...(each.moderatorId ? [each.moderatorId] : [])]);
  return {
    ...summaryOf(modCase),
    related: related.map((other) => ({
      ...summaryOf(other),
      endedThis: modCase.endedAt !== null && other.createdAt.getTime() === modCase.endedAt.getTime(),
    })),
    changeIssue: issueOf(changeIssue),
    deleteIssue: issueOf(deleteIssue(member, modCase)),
    isRunning: canChangeEnd(modCase),
    isRunningTempBan: isRunningTempBan(modCase),
    maxDays: modCase.type === 'timeout' ? MAX_TIMEOUT_DAYS : MAX_BAN_DAYS,
    limits: { reason: MAX_REASON_LENGTH },
    people: await membersOf(guild, ids),
  };
}

export async function getCasePage(access: Access, caseId: string): Promise<CaseAnswer> {
  requireModerator(access);
  return answerOf(access, await load(access.guild.id, caseId));
}

/** Its case, checked again right before a change, as the page may be old: anyone who can't change it gets `caseIssue`. */
async function loadToChange(access: Access, caseId: string) {
  requireModerator(access);
  const modCase = await load(access.guild.id, caseId);
  if (await caseChangeIssue(access.guild, access.member, modCase)) throw new ApiError('caseIssue');
  return modCase;
}

/** Reasons from Discord's audit log can be longer than the bot's own, so one as long as the one there is fine too. */
const asReason = (value: unknown, current: string | null) => orNull(asText(Math.max(MAX_REASON_LENGTH, current?.length ?? 0)))(value)?.trim() || null;

export async function saveCaseReason(access: Access, caseId: string, body: unknown): Promise<CaseAnswer> {
  const modCase = await loadToChange(access, caseId);
  const reason = asReason(asFields(body).reason, modCase.reason);
  if (!(await setCaseReason(access.guild.id, caseId, reason))) throw new ApiError('gone');
  return answerOf(access, { ...modCase, reason });
}

/** Delete a case. Its number isn't used again. A temporary ban that's on stays, for good, as nothing lifts it then. */
export async function removeCase(access: Access, caseId: string): Promise<null> {
  const modCase = await loadToChange(access, caseId);
  if (deleteIssue(access.member, modCase)) throw new ApiError('caseIssue');
  if (!(await deleteCase(access.guild.id, caseId))) throw new ApiError('gone');
  return null;
}

/** Change when a running timeout or ban ends, or make a ban one for good with null, like with "Change end" in Discord. */
export async function saveCaseEnd(access: Access, caseId: string, body: unknown): Promise<CaseAnswer> {
  const sent = asFields(body).expiresAt;
  if (sent !== null && (typeof sent !== 'number' || !Number.isFinite(sent))) throw new ApiError('invalid');
  return oneAtATime(access.guild.id, (await load(access.guild.id, caseId)).userId, async () => {
    const modCase = await loadToChange(access, caseId);
    const now = Date.now();
    const maxDays = modCase.type === 'timeout' ? MAX_TIMEOUT_DAYS : MAX_BAN_DAYS;
    if (sent !== null && (sent <= now || sent - now > maxDays * DAY)) throw new ApiError('invalid');
    const end = sent === null ? null : new Date(sent);
    const result = await moveCaseEnd(access.guild, access.member, modCase, end, getTranslate(access.guild.preferredLocale));
    if ('notRunning' in result) throw new ApiError('notRunning');
    if ('issue' in result) throw new ApiError('caseIssue');
    if ('failed' in result) throw new ApiError('failed');
    return answerOf(access, result.moved);
  });
}

/** End a running timeout or ban right away, as a case of its own, like "now" in Discord's "Change end". */
export async function liftCaseHere(access: Access, caseId: string, body: unknown): Promise<CaseLiftAnswer> {
  return oneAtATime(access.guild.id, (await load(access.guild.id, caseId)).userId, async () => {
    const modCase = await loadToChange(access, caseId);
    if (!canChangeEnd(modCase)) throw new ApiError('notRunning');
    const reason = orNull(asText(MAX_REASON_LENGTH))(asFields(body).reason)?.trim() || null;
    const result = await liftCase(access.guild, access.member, modCase, reason);
    if ('issue' in result) throw new ApiError('caseIssue');
    if ('failed' in result) throw new ApiError('failed');
    if ('alreadyOver' in result) return { case: await answerOf(access, result.alreadyOver), alreadyOver: true };
    return { case: await answerOf(access, result.ended), alreadyOver: false };
  });
}
