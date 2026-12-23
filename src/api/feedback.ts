import type { Client } from 'discord.js';

import { requireDeveloper } from 'api/admin';
import { peopleOf, searchFor } from 'api/adminPeople';
import { asFields, asOneOf, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { localeOf } from 'api/me';
import type {
  AdminFeedbackAnswer,
  AdminFeedbackItemAnswer,
  AdminFeedbackSummary,
  FeedbackLimits,
  FeedbackMessage,
  FeedbackSummary,
  MyFeedbackAnswer,
  MyFeedbackItemAnswer,
} from 'api/types';

import {
  deleteFeedback,
  type Feedback,
  FEEDBACK_KINDS,
  FEEDBACK_STATES,
  FEEDBACK_STATUSES,
  type FeedbackMessage as StoredMessage,
  type FeedbackWithCount,
  type FeedbackWithMessages,
  getFeedback,
  getUserFeedback,
  listFeedback,
  setFeedbackRead,
} from 'database/feedback';

import {
  answerAsDeveloper,
  MAX_FEEDBACK_PER_DAY,
  MAX_FEEDBACK_TEXT,
  MAX_FEEDBACK_TITLE,
  nextFeedbackAt,
  replyToFeedback,
  sendFeedback,
} from 'utility/feedback/actions';
import { clampPage } from 'utility/pagination';

/** Bug reports and feature requests about the bot: the developers' pages, and the ones of whoever sent them. */

/** How many reports a page of the developers' list shows. */
const LIST_PAGE_SIZE = 20;
/** The longest search, as titles can't be longer. */
const MAX_SEARCH = MAX_FEEDBACK_TITLE;

const LIMITS: FeedbackLimits = { title: MAX_FEEDBACK_TITLE, text: MAX_FEEDBACK_TEXT, perDay: MAX_FEEDBACK_PER_DAY };

/** Something written, which can't only be spaces. */
function asWritten(max: number) {
  const check = asText(max);
  return (value: unknown) => {
    const text = check(value).trim();
    if (!text) throw new ApiError('invalid');
    return text;
  };
}

const summaryOf = (feedback: Feedback, replies: number): FeedbackSummary => ({
  id: feedback.id,
  number: feedback.number,
  kind: feedback.kind,
  status: feedback.status,
  title: feedback.title,
  createdAt: feedback.createdAt.getTime(),
  replies,
});

const repliesTo = ({ messages }: FeedbackWithMessages) => messages.filter(({ text }) => text !== null).length;

const messageOf = ({ id, byDeveloper, text, status, createdAt }: StoredMessage): FeedbackMessage => ({
  id,
  byDeveloper,
  text,
  status,
  at: createdAt.getTime(),
});

const forDevelopers = (feedback: Feedback, replies: number): AdminFeedbackSummary => ({
  ...summaryOf(feedback, replies),
  authorId: feedback.authorId,
  isWaiting: feedback.waiting,
});

/** A page of the reports, newest first, of one kind and in one state or all, found by a part of them, their number or who wrote them. */
export async function getFeedbackPage(client: Client<true>, userId: string, params: URLSearchParams): Promise<AdminFeedbackAnswer> {
  await requireDeveloper(client, userId);
  const pick = <T extends string>(name: string, options: T[]) => (params.get(name) ? asOneOf(options)(params.get(name)) : null);
  const kind = pick('kind', FEEDBACK_KINDS);
  const state = pick('state', FEEDBACK_STATES);
  const search = searchFor(client, params.get('search'), MAX_SEARCH);
  const { counts } = await listFeedback({ kind, state, search }, 0, 0);
  const total = state ? counts[state] : FEEDBACK_STATUSES.reduce((sum, status) => sum + counts[status], 0);
  const { page, pages } = clampPage(Number(params.get('page') ?? 1) - 1, total, LIST_PAGE_SIZE);
  const { items } = await listFeedback({ kind, state, search }, page * LIST_PAGE_SIZE, LIST_PAGE_SIZE);
  return {
    items: items.map((item: FeedbackWithCount) => forDevelopers(item, item._count.messages)),
    kind,
    state,
    search: search?.text ?? '',
    counts,
    total,
    page: page + 1,
    pages,
    people: await peopleOf(
      client,
      items.map(({ authorId }) => authorId),
    ),
  };
}

async function itemFor(client: Client<true>, feedback: FeedbackWithMessages): Promise<AdminFeedbackItemAnswer> {
  const { guildId, website, messages, authorId, text } = feedback;
  return {
    ...forDevelopers(feedback, repliesTo(feedback)),
    text,
    source: website ? 'website' : guildId ? { id: guildId, name: client.guilds.cache.get(guildId)?.name ?? null } : 'dm',
    messages: messages.map((message) => ({ ...messageOf(message), authorId: message.authorId })),
    people: await peopleOf(client, [authorId, ...messages.map((message) => message.authorId)]),
    limits: LIMITS,
  };
}

export async function getFeedbackItem(client: Client<true>, userId: string, id: string): Promise<AdminFeedbackItemAnswer> {
  await requireDeveloper(client, userId);
  const feedback = await getFeedback(id);
  if (!feedback) throw new ApiError('gone');
  return itemFor(client, feedback);
}

/** Answer a report, change its status, or both. Whoever wrote it is told. */
export async function answerFeedbackItem(client: Client<true>, userId: string, id: string, body: unknown): Promise<AdminFeedbackItemAnswer> {
  await requireDeveloper(client, userId);
  const fields = asFields(body);
  const text = orNull(asWritten(MAX_FEEDBACK_TEXT))(fields.text);
  const answered = await answerAsDeveloper(client, id, userId, text, asOneOf(FEEDBACK_STATUSES)(fields.status));
  if (!answered) throw new ApiError('gone');
  return { ...(await itemFor(client, answered.feedback)), isDelivered: answered.isDelivered };
}

/** Take a report off what waits for an answer, without telling anyone. */
export async function markFeedbackRead(client: Client<true>, userId: string, id: string): Promise<AdminFeedbackItemAnswer> {
  await requireDeveloper(client, userId);
  if (!(await setFeedbackRead(id))) throw new ApiError('gone');
  return getFeedbackItem(client, userId, id);
}

export async function removeFeedbackItem(client: Client<true>, userId: string, id: string): Promise<null> {
  await requireDeveloper(client, userId);
  if (!(await deleteFeedback(id))) throw new ApiError('gone');
  return null;
}

/** What someone sees of their own report. Which developer answered isn't said. */
const mineOf = (feedback: FeedbackWithMessages): MyFeedbackItemAnswer => ({
  ...summaryOf(feedback, repliesTo(feedback)),
  text: feedback.text,
  messages: feedback.messages.map(messageOf),
  limits: LIMITS,
});

export async function getMyFeedback(userId: string): Promise<MyFeedbackAnswer> {
  const [items, nextAt] = await Promise.all([getUserFeedback(userId), nextFeedbackAt(userId)]);
  return { items: items.map((item) => summaryOf(item, item._count.messages)), nextAt: nextAt?.getTime() ?? null, limits: LIMITS };
}

export async function getMyFeedbackItem(userId: string, id: string): Promise<MyFeedbackItemAnswer> {
  const feedback = await getFeedback(id);
  if (feedback?.authorId !== userId) throw new ApiError('gone');
  return mineOf(feedback);
}

export async function sendMyFeedback(client: Client<true>, userId: string, body: unknown, locale: string | null): Promise<MyFeedbackItemAnswer> {
  const fields = asFields(body);
  const sent = await sendFeedback(client, {
    kind: asOneOf(FEEDBACK_KINDS)(fields.kind),
    title: asWritten(MAX_FEEDBACK_TITLE)(fields.title),
    text: asWritten(MAX_FEEDBACK_TEXT)(fields.text),
    authorId: userId,
    locale: localeOf(locale),
    guildId: null,
    website: true,
  });
  if ('nextAt' in sent) throw new ApiError('feedbackLimit');
  return mineOf(sent.feedback);
}

export async function replyToMyFeedback(client: Client<true>, userId: string, id: string, body: unknown): Promise<MyFeedbackItemAnswer> {
  const replied = await replyToFeedback(client, id, userId, asWritten(MAX_FEEDBACK_TEXT)(asFields(body).text));
  if ('feedback' in replied) return mineOf(replied.feedback);
  throw new ApiError('gone' in replied ? 'gone' : 'tooFast');
}

export async function removeMyFeedback(userId: string, id: string): Promise<null> {
  if (!(await deleteFeedback(id, userId))) throw new ApiError('gone');
  return null;
}
