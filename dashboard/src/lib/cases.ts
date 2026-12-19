import 'server-only';

import { BotError } from '@/lib/bot';

/** What the bot answers about cases, or null for those who can't moderate members, who see a note instead. */
export const orNotModerator = <T>(answer: Promise<T>): Promise<T | null> =>
  answer.catch((error) => {
    if (error instanceof BotError && error.code === 'notModerator') return null;
    throw error;
  });
