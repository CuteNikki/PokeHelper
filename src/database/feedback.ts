import { prisma } from 'database/index';
import { escapeWildcards } from 'database/search';

import type { Feedback, FeedbackKind, FeedbackMessage, FeedbackStatus, Prisma } from 'generated/prisma/client';

export type { Feedback, FeedbackKind, FeedbackMessage, FeedbackStatus };

export const FEEDBACK_KINDS: FeedbackKind[] = ['bug', 'feature'];
export const FEEDBACK_STATUSES: FeedbackStatus[] = ['open', 'accepted', 'done', 'declined'];

/** What the developers' list is filtered by: a status, or whatever waits for an answer from them. */
export type FeedbackState = FeedbackStatus | 'waiting';
export const FEEDBACK_STATES: FeedbackState[] = ['waiting', ...FEEDBACK_STATUSES];

const inState = (state: FeedbackState): Prisma.FeedbackWhereInput => (state === 'waiting' ? { waiting: true } : { status: state });

const WITH_MESSAGES = { messages: { orderBy: { createdAt: 'asc' } } } satisfies Prisma.FeedbackInclude;
export type FeedbackWithMessages = Prisma.FeedbackGetPayload<{ include: typeof WITH_MESSAGES }>;

/** With how often something was written about it since, as lists only show that. */
const WITH_COUNT = { _count: { select: { messages: { where: { text: { not: null } } } } } } satisfies Prisma.FeedbackInclude;
export type FeedbackWithCount = Prisma.FeedbackGetPayload<{ include: typeof WITH_COUNT }>;

export type NewFeedback = Pick<Feedback, 'kind' | 'title' | 'text' | 'authorId' | 'locale' | 'guildId' | 'website'>;

export const createFeedback = (data: NewFeedback): Promise<FeedbackWithMessages> => prisma.feedback.create({ data, include: WITH_MESSAGES });

/** When someone sent their last reports since a time, oldest first. */
export const getFeedbackTimesSince = async (authorId: string, since: Date) =>
  (await prisma.feedback.findMany({ where: { authorId, createdAt: { gt: since } }, select: { createdAt: true }, orderBy: { createdAt: 'asc' } })).map(
    ({ createdAt }) => createdAt,
  );

export const getFeedback = (id: string): Promise<FeedbackWithMessages | null> => prisma.feedback.findUnique({ where: { id }, include: WITH_MESSAGES });

/** Everything someone sent, newest first. */
export const getUserFeedback = (authorId: string): Promise<FeedbackWithCount[]> =>
  prisma.feedback.findMany({ where: { authorId }, include: WITH_COUNT, orderBy: { number: 'desc' } });

/** How many reports someone sent, and how many of them aren't done or declined. */
export async function countUserFeedback(authorId: string) {
  const [total, open] = await Promise.all([
    prisma.feedback.count({ where: { authorId } }),
    prisma.feedback.count({ where: { authorId, status: { in: ['open', 'accepted'] } } }),
  ]);
  return { total, open };
}

/** What the developers look for: a kind, a state, and a text, a number like 12, or whoever wrote it. Null for everything. */
export interface FeedbackQuery {
  kind: FeedbackKind | null;
  state: FeedbackState | null;
  search: { text: string; userIds: string[] } | null;
}

/** The largest number Postgres takes for a report's, past which there can't be one. */
const MAX_NUMBER = 2 ** 31 - 1;

function matching(search: FeedbackQuery['search']): Prisma.FeedbackWhereInput {
  if (!search) return {};
  const contains = { contains: escapeWildcards(search.text), mode: 'insensitive' } as const;
  const number = /^#?(\d+)$/.exec(search.text)?.[1];
  return {
    OR: [
      { title: contains },
      { text: contains },
      { authorId: { in: [search.text, ...search.userIds] } },
      ...(number && Number(number) <= MAX_NUMBER ? [{ number: Number(number) }] : []),
    ],
  };
}

/** A page of the reports, newest first, with how many there are in each state for the same kind and search. */
export async function listFeedback({ kind, state, search }: FeedbackQuery, skip: number, take: number) {
  const found: Prisma.FeedbackWhereInput = { AND: [kind ? { kind } : {}, matching(search)] };
  const [items, waiting, byStatus] = await Promise.all([
    prisma.feedback.findMany({
      where: { AND: [found, state ? inState(state) : {}] },
      include: WITH_COUNT,
      orderBy: { number: 'desc' },
      skip,
      take,
    }),
    prisma.feedback.count({ where: { AND: [found, { waiting: true }] } }),
    prisma.feedback.groupBy({ by: ['status'], where: found, _count: true }),
  ]);
  const countOf = (status: FeedbackStatus) => byStatus.find((entry) => entry.status === status)?._count ?? 0;
  const counts: Record<FeedbackState, number> = {
    waiting,
    open: countOf('open'),
    accepted: countOf('accepted'),
    done: countOf('done'),
    declined: countOf('declined'),
  };
  return { items, counts };
}

/** Add what whoever sent a report wrote about it since, which waits for the developers then. Returns null if it's gone or not theirs. */
export const addAuthorMessage = (id: string, authorId: string, text: string): Promise<FeedbackWithMessages | null> =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.feedback.updateMany({ where: { id, authorId }, data: { waiting: true } });
    if (count === 0) return null;
    await tx.feedbackMessage.create({ data: { feedbackId: id, authorId, byDeveloper: false, text } });
    return tx.feedback.findUnique({ where: { id }, include: WITH_MESSAGES });
  });

/**
 * Answer a report as a developer: with a text, another status, or both. Returns it with whether the status changed, or null if it's gone.
 * Nothing is noted when there's no text and it already has the status, like when two developers do the same.
 */
export const answerFeedback = (id: string, developerId: string, text: string | null, status: FeedbackStatus) =>
  prisma.$transaction(async (tx) => {
    // Only one of two at once changes it
    const { count } = await tx.feedback.updateMany({ where: { id, status: { not: status } }, data: { status } });
    const isChanged = count > 0;
    const { count: found } = await tx.feedback.updateMany({ where: { id }, data: { waiting: false } });
    if (found === 0) return null;
    if (text !== null || isChanged)
      await tx.feedbackMessage.create({ data: { feedbackId: id, authorId: developerId, byDeveloper: true, text, status: isChanged ? status : null } });
    const feedback = await tx.feedback.findUniqueOrThrow({ where: { id }, include: WITH_MESSAGES });
    return { feedback, isChanged };
  });

/** Note that a report needs no answer right now. Returns whether it was still there. */
export const setFeedbackRead = async (id: string) => (await prisma.feedback.updateMany({ where: { id }, data: { waiting: false } })).count > 0;

/** Delete a report with everything written about it, of someone if that's given. Returns whether it was there. Its number isn't used again. */
export const deleteFeedback = async (id: string, authorId?: string) => (await prisma.feedback.deleteMany({ where: { id, authorId } })).count > 0;
