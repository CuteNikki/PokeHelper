import { prisma } from 'database/index';

import type { BlacklistEnding, BlacklistEntry, BlacklistKind, Prisma } from 'generated/prisma/client';

export type { BlacklistEnding, BlacklistEntry, BlacklistKind };

/** Whether an entry still counts, waits for an answer to its appeal, which is one that still counts, or ran out or was ended. */
export type BlacklistState = 'active' | 'appeals' | 'over';
export const BLACKLIST_STATES: BlacklistState[] = ['active', 'appeals', 'over'];

/** An appeal that nobody answered yet. */
const OPEN_APPEAL = { appealedAt: { not: null }, appealDeniedAt: null } satisfies Prisma.BlacklistEntryWhereInput;

function inState(state: BlacklistState, now: Date): Prisma.BlacklistEntryWhereInput {
  if (state === 'over') return { OR: [{ endedAt: { not: null } }, { expiresAt: { lte: now } }] };
  return { endedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], ...(state === 'appeals' && OPEN_APPEAL) };
}

export const isActive = ({ endedAt, expiresAt }: Pick<BlacklistEntry, 'endedAt' | 'expiresAt'>, now = new Date()) =>
  endedAt === null && (expiresAt === null || expiresAt > now);

/** Everyone and every server that's on the blacklist right now. */
export const getActiveEntries = (now = new Date()) =>
  prisma.blacklistEntry.findMany({ where: inState('active', now), select: { kind: true, targetId: true, reason: true, expiresAt: true } });

/** What's looked for in the blacklist: a part of an ID or a server's name, or some users by their IDs. */
export interface BlacklistSearch {
  text: string;
  userIds: string[];
}

/** Prisma passes these on as wildcards, while someone looking for them means the characters. */
const escapeWildcards = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/** A page of the entries, newest first, in one state or all, with how many there are in each for the same search. */
export async function listBlacklistEntries(state: BlacklistState | null, search: BlacklistSearch | null, skip: number, take: number, now = new Date()) {
  const text = escapeWildcards(search?.text ?? '');
  const found: Prisma.BlacklistEntryWhereInput = search
    ? {
        OR: [{ targetId: { contains: text } }, { name: { contains: text, mode: 'insensitive' } }, { kind: 'user', targetId: { in: search.userIds } }],
      }
    : {};
  const countOf = (each: BlacklistState) => prisma.blacklistEntry.count({ where: { AND: [found, inState(each, now)] } });
  const [entries, active, appeals, over] = await Promise.all([
    prisma.blacklistEntry.findMany({ where: { AND: [found, state ? inState(state, now) : {}] }, orderBy: { number: 'desc' }, skip, take }),
    countOf('active'),
    countOf('appeals'),
    countOf('over'),
  ]);
  return { entries, counts: { active, appeals, over } };
}

export const getBlacklistEntry = (id: string) => prisma.blacklistEntry.findUnique({ where: { id } });

/** The newest of the other entries about the same user or server. */
export const getOtherEntries = ({ id, kind, targetId }: BlacklistEntry, take: number) =>
  prisma.blacklistEntry.findMany({ where: { kind, targetId, id: { not: id } }, orderBy: { number: 'desc' }, take });

export type NewBlacklistEntry = Pick<BlacklistEntry, 'kind' | 'targetId' | 'name' | 'moderatorId' | 'reason' | 'expiresAt'>;

/** Put someone or a server on the blacklist. An entry about them that's still active ends with it, so there's never more than one. */
export const createBlacklistEntry = (data: NewBlacklistEntry) =>
  prisma.$transaction(async (tx) => {
    const now = new Date();
    const { kind, targetId, moderatorId } = data;
    await tx.blacklistEntry.updateMany({
      where: { AND: [{ kind, targetId }, inState('active', now)] },
      data: { endedAt: now, endedById: moderatorId, ending: 'replaced' },
    });
    // A name that's known from before is kept when the bot doesn't see the server anymore
    const named = data.name ? null : await tx.blacklistEntry.findFirst({ where: { kind, targetId, name: { not: null } }, orderBy: { number: 'desc' } });
    return tx.blacklistEntry.create({ data: { ...data, name: data.name ?? named?.name ?? null, createdAt: now } });
  });

/** Change why. Returns whether the entry was still there. */
export const setBlacklistReason = async (id: string, reason: string | null) =>
  (await prisma.blacklistEntry.updateMany({ where: { id }, data: { reason } })).count > 0;

/** Change when an active entry runs out, or make it one for good with null. Returns whether it was still active. */
export const setBlacklistEnd = async (id: string, expiresAt: Date | null, now = new Date()) =>
  (await prisma.blacklistEntry.updateMany({ where: { AND: [{ id }, inState('active', now)] }, data: { expiresAt } })).count > 0;

/** End an active entry now, after an appeal or not. One that's waiting for an answer is accepted with it. Returns whether it was still active, so only one can end it. */
export async function endBlacklistEntry(id: string, endedById: string, endReason: string | null, isAppealed: boolean, now = new Date()) {
  const end = async (state: BlacklistState, ending: BlacklistEnding) =>
    (await prisma.blacklistEntry.updateMany({ where: { AND: [{ id }, inState(state, now)] }, data: { endedAt: now, endedById, endReason, ending } })).count > 0;
  return (await end('appeals', 'appealed')) || end('active', isAppealed ? 'appealed' : 'lifted');
}

/** The newest entry about a user, which is the active one if there is one. */
export const getLatestUserEntry = (userId: string) =>
  prisma.blacklistEntry.findFirst({ where: { kind: 'user', targetId: userId }, orderBy: { number: 'desc' } });

/** The newest entry about each of some servers, without those that never were on the blacklist. */
export const getLatestServerEntries = (guildIds: string[]) =>
  prisma.blacklistEntry.findMany({ where: { kind: 'server', targetId: { in: guildIds } }, distinct: ['targetId'], orderBy: { number: 'desc' } });

/** Note an appeal. Returns whether it was, as there's only one per entry, and only while that's active. */
export const setBlacklistAppeal = async (id: string, appealedById: string, appealText: string, now = new Date()) =>
  (
    await prisma.blacklistEntry.updateMany({
      where: { AND: [{ id, appealedAt: null }, inState('active', now)] },
      data: { appealText, appealedById, appealedAt: now },
    })
  ).count > 0;

/** Turn an appeal down. Returns whether it was still waiting for an answer. */
export const denyBlacklistAppeal = async (id: string, appealDeniedById: string, appealAnswer: string | null, now = new Date()) =>
  (await prisma.blacklistEntry.updateMany({ where: { AND: [{ id }, inState('appeals', now)] }, data: { appealDeniedAt: now, appealDeniedById, appealAnswer } }))
    .count > 0;

/** Delete an entry. Returns whether it was still there. Its number isn't used again. */
export const deleteBlacklistEntry = async (id: string) => (await prisma.blacklistEntry.deleteMany({ where: { id } })).count > 0;

/** Note the name of a server that was put on the blacklist by its ID before the bot ever saw it. */
export const nameBlacklistedServer = (targetId: string, name: string) =>
  prisma.blacklistEntry.updateMany({ where: { kind: 'server', targetId, name: null }, data: { name } });
