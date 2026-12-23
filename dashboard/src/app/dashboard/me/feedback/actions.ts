'use server';

import type { MyFeedbackInput, MyFeedbackReplyInput } from 'bot/api';
import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';

import { askBot } from '@/lib/action';
import * as bot from '@/lib/bot';
import { ME_PATH } from '@/lib/pages';

/** Change something. Their overview says how many they sent, so it changes with it. */
async function change<T>(run: (userId: string) => Promise<T>) {
  const result = await askBot(run);
  revalidatePath(ME_PATH, 'layout');
  return result;
}

/** They're told about answers in the language they see the website in. */
export const sendFeedback = async (input: MyFeedbackInput) => {
  const locale = await getLocale();
  return change((userId) => bot.postMyFeedback(userId, input, locale));
};
export const replyToFeedback = async (id: string, input: MyFeedbackReplyInput) => change((userId) => bot.postMyFeedbackReply(userId, id, input));
export const deleteMyFeedback = async (id: string) => change((userId) => bot.deleteMyFeedback(userId, id));
