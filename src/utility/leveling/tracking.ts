import { forgetTrackedBefore, saveMessages, type TrackedMessage } from 'database/levelingTracking';

import { DAY } from 'utility/duration';
import { logger } from 'utility/logger';

/** How long single messages and time in voice are kept, as the privacy policy says. What they add up to per day stays. */
export const TRACKING_KEPT = 90 * DAY;
/** How many messages wait at most, past which more are dropped until they're saved, so a failing database can't fill the memory. */
const MAX_WAITING = 50_000;
/** How many are saved with one query. */
const BATCH = 5_000;

/** Messages that didn't earn XP, saved together every few seconds, so chatting on cooldown isn't a write for every message. */
let waiting: TrackedMessage[] = [];
let saving: Promise<void> = Promise.resolve();

/** Note a message that didn't earn XP, and why. */
export function trackMessage(message: Omit<TrackedMessage, 'baseXp' | 'xp'>) {
  if (waiting.length < MAX_WAITING) waiting.push({ ...message, baseXp: 0, xp: 0 });
}

async function saveWaiting() {
  while (waiting.length > 0) {
    const batch = waiting.slice(0, BATCH);
    waiting = waiting.slice(BATCH);
    try {
      await saveMessages(batch);
    } catch (error) {
      logger.warn(error, 'Failed to save the messages for leveling, trying again later');
      waiting = [...batch, ...waiting];
      return;
    }
  }
}

/** Save what's waiting, after what's being saved already, so once this is done nothing from before is still on its way. */
export function flushMessages(): Promise<void> {
  saving = saving.then(saveWaiting);
  return saving;
}

/** Forget single messages and time in voice once they're older than they're kept. */
export const runTrackingCleanup = (now = Date.now()) => forgetTrackedBefore(new Date(now - TRACKING_KEPT));
