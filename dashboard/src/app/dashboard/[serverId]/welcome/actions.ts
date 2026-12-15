'use server';

import type { ApiErrorCode, WelcomeAnswer, WelcomeSaveInput, WelcomeTestAnswer, WelcomeTestInput } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { BotError, postWelcomeTest, putWelcome } from '@/lib/bot';
import { getSession } from '@/lib/session';

export type ActionResult<T> = { answer: T } | { error: ApiErrorCode };

/** Ask the bot for whoever is logged in. What goes wrong is returned, as errors thrown in an action lose what they say. */
async function ask<T>(run: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  const session = await getSession();
  if (!session) return { error: 'unauthorized' };
  try {
    return { answer: await run(session.user.id) };
  } catch (error) {
    if (error instanceof BotError) return { error: error.code };
    console.error('Failed to ask the bot', error);
    return { error: 'failed' };
  }
}

export async function saveWelcome(serverId: string, input: WelcomeSaveInput): Promise<ActionResult<WelcomeAnswer>> {
  const result = await ask((userId) => putWelcome(userId, serverId, input));
  // The browser remembers pages it showed, so going back to this one or the overview would show what it was before
  revalidatePath('/dashboard/[serverId]', 'layout');
  return result;
}

export async function testWelcome(serverId: string, input: WelcomeTestInput): Promise<ActionResult<WelcomeTestAnswer>> {
  return ask((userId) => postWelcomeTest(userId, serverId, input));
}
