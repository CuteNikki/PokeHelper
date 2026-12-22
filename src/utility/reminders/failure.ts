import type { Reminder } from 'generated/prisma/client';

import { isRefused } from 'utility/discord';
import { DAY, MINUTE } from 'utility/duration';

/** How long to wait before each time a reminder is tried again, when Discord had a problem. After the last one it's given up on. */
const RETRY_DELAYS = [MINUTE, 5 * MINUTE, 15 * MINUTE, 60 * MINUTE];
/** How long a repeating reminder is kept while it can't be delivered, as long as the data of a server the bot left. */
const KEEP_FAILING = 30 * DAY;

/** Why a reminder didn't arrive one way, and whether it could work a bit later. */
export interface Failure {
  reason: string;
  temporary: boolean;
}

/** An error while sending as a failure. Discord saying no stays a no, like for closed DMs, but anything else can be over in a minute. */
export const failureOf = (error: unknown): Failure => ({
  reason: error instanceof Error ? error.message : String(error),
  temporary: !isRefused(error),
});

/**
 * What to do with a reminder that arrived neither way: try it again at a time, give up on this time, or, for a repeating one that
 * hasn't arrived for long, delete it.
 */
export function afterFailure(
  reminder: Pick<Reminder, 'repeat' | 'retries' | 'failingSince'>,
  failures: Failure[],
  now: Date,
): { action: 'retry'; at: Date } | { action: 'skip'; startsFailing: boolean } | { action: 'delete' } {
  const temporary = failures.some((failure) => failure.temporary);
  const delay = RETRY_DELAYS[reminder.retries];
  if (temporary && delay !== undefined) return { action: 'retry', at: new Date(now.getTime() + delay) };
  // Problems of Discord say nothing about whether the next one can arrive
  if (temporary || !reminder.repeat) return { action: 'skip', startsFailing: false };
  if (!reminder.failingSince) return { action: 'skip', startsFailing: true };
  return now.getTime() - reminder.failingSince.getTime() >= KEEP_FAILING ? { action: 'delete' } : { action: 'skip', startsFailing: false };
}
