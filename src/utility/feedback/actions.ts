import type { Client } from 'discord.js';

import {
  addAuthorMessage,
  answerFeedback,
  createFeedback,
  type FeedbackStatus,
  type FeedbackWithMessages,
  getFeedbackTimesSince,
  type NewFeedback,
} from 'database/feedback';

import { sendDm, tellDevelopers } from 'utility/directMessages';
import { DAY, MINUTE } from 'utility/duration';
import { buildFeedbackAnswer, buildFeedbackReply, buildNewFeedback } from 'utility/feedback/messages';
import { getTranslate } from 'utility/i18next';
import { KeyedQueue } from 'utility/queue';
import { type BurstLimit, takeBurst } from 'utility/rateLimit';

/**
 * Bug reports and feature requests about the bot itself. They're sent with /feedback or on the website, and only the bot's developers and
 * whoever wrote one see it. Both can write about it back and forth, in DMs or on the website, and hear about it by DM.
 */

export const MAX_FEEDBACK_TITLE = 100;
/** The most characters of a report, and of each answer. */
export const MAX_FEEDBACK_TEXT = 2000;
/** The most reports someone can send in a day, as each is a DM to the developers. */
export const MAX_FEEDBACK_PER_DAY = 10;
/** What someone can write about their reports, which are DMs to the developers too. */
const REPLY_LIMIT: BurstLimit = { uses: 5, window: MINUTE };

/** When someone can send another report, or null if they can now. */
export async function nextFeedbackAt(userId: string, now = Date.now()): Promise<Date | null> {
  const times = await getFeedbackTimesSince(userId, new Date(now - DAY));
  // The oldest of the last ones frees the next, once it's a day old
  const oldest = times.at(-MAX_FEEDBACK_PER_DAY);
  return oldest ? new Date(oldest.getTime() + DAY) : null;
}

/** One after another for each person, so several at once can't pass the limit. */
const queue = new KeyedQueue();

/** Send a report to the developers. Returns when the next one can be sent if there were too many. */
export async function sendFeedback(client: Client<true>, input: NewFeedback): Promise<{ feedback: FeedbackWithMessages } | { nextAt: Date }> {
  const sent = await queue.run(input.authorId, async () => (await nextFeedbackAt(input.authorId)) ?? createFeedback(input));
  if (sent instanceof Date) return { nextAt: sent };
  const guild = input.guildId ? (client.guilds.cache.get(input.guildId) ?? null) : null;
  await tellDevelopers(client, (t) => buildNewFeedback(sent, guild, t));
  return { feedback: sent };
}

/** Add what someone wrote about their own report. Returns when they can write again if that was too much, or that it's gone. */
export async function replyToFeedback(
  client: Client<true>,
  id: string,
  authorId: string,
  text: string,
): Promise<{ feedback: FeedbackWithMessages } | { nextAt: number } | { gone: true }> {
  const nextAt = takeBurst(`feedback:${authorId}`, REPLY_LIMIT);
  if (nextAt !== null) return { nextAt };
  const feedback = await addAuthorMessage(id, authorId, text);
  if (!feedback) return { gone: true };
  await tellDevelopers(client, (t) => buildFeedbackReply(feedback, text, t));
  return { feedback };
}

/**
 * Answer a report as a developer, with a text, another status or both, which whoever wrote it is told in one DM. Without a status it stays.
 * Returns whether they got it, or null when nothing changed and there was nothing to tell. Null instead of all that if it's gone.
 */
export async function answerAsDeveloper(client: Client<true>, id: string, developerId: string, text: string | null, status: FeedbackStatus) {
  const answered = await answerFeedback(id, developerId, text, status);
  if (!answered) return null;
  const { feedback, isChanged } = answered;
  if (text === null && !isChanged) return { feedback, isDelivered: null };
  return { feedback, isDelivered: await sendDm(client, feedback.authorId, buildFeedbackAnswer(feedback, text, getTranslate(feedback.locale))) };
}
