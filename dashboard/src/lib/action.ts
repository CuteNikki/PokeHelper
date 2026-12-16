import 'server-only';

import type { ApiErrorCode } from 'bot/api';

import { BotError } from '@/lib/bot';
import { getSession } from '@/lib/session';

export type ActionResult<T> = { answer: T } | { error: ApiErrorCode };

/** Ask the bot for whoever is logged in. What goes wrong is returned, as errors thrown in an action lose what they say. */
export async function askBot<T>(run: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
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
