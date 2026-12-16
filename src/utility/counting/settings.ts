import type { GuildCounting } from 'generated/prisma/client';

/** How many lives a run can have, besides unlimited, which is null. */
export const LIVES = [1, 3, 5];

/** What can be changed about a game, unlike how far it got. */
export type CountingOptions = Pick<
  GuildCounting,
  'enabled' | 'channelId' | 'maxLives' | 'regenerateLives' | 'allowMath' | 'milestoneReactions' | 'publicLeaderboard'
>;

/**
 * What to save when options of a game change, with what else changes because of them.
 * @param now The ID a message sent right now would have.
 */
export function countingChanges(before: CountingOptions, changes: Partial<CountingOptions>, now: string): Partial<GuildCounting> {
  const after = { ...before, ...changes };
  const isMoved = after.channelId !== before.channelId;
  return {
    ...changes,
    // Checking starts from now in a new channel or when it's turned back on, so what was said there before is left alone
    ...((isMoved || (after.enabled && !before.enabled)) && { lastCheckedMessageId: now }),
    // The jump links point at messages in the old channel, so they're dropped
    ...(isMoved && { lastNumberMessageId: null, highestNumberMessageId: null }),
    // Starting over with the new number of lives, rather than keeping a count that may not fit
    ...(after.maxLives !== before.maxLives && { livesLeft: after.maxLives ?? 0 }),
  };
}
