'use server';

import type { FeedbackAnswerInput } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { askBot } from '@/lib/action';
import * as bot from '@/lib/bot';
import { ADMIN_FEEDBACK_PATH } from '@/lib/pages';

/** Change something. The browser remembers the list, so going back to it would show what it was before. */
async function change<T>(run: (userId: string) => Promise<T>) {
  const result = await askBot(run);
  revalidatePath(ADMIN_FEEDBACK_PATH, 'layout');
  return result;
}

export const findFeedback = async (query: bot.FeedbackQuery) => askBot((userId) => bot.fetchFeedback(userId, query));
export const answerFeedback = async (id: string, input: FeedbackAnswerInput) => change((userId) => bot.postFeedbackAnswer(userId, id, input));
export const markFeedbackRead = async (id: string) => change((userId) => bot.postFeedbackRead(userId, id));
export const deleteFeedback = async (id: string) => change((userId) => bot.deleteFeedback(userId, id));
