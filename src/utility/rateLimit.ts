import { time, TimestampStyles } from 'discord.js';

import { SECOND } from 'utility/duration';
import type { Translate } from 'utility/i18next';

/** A limit on using the same button or select: a few in a row is fine, only clicking faster than anyone reads is stopped. */
export interface BurstLimit {
  /** How many uses fit in the window. */
  uses: number;
  /** In milliseconds. */
  window: number;
}

const DEFAULT_BURST: BurstLimit = { uses: 6, window: 5 * SECOND };

/** When each key, like a button and a user, was used within its window. */
const recent = new Map<string, number[]>();
/** Past this many keys, the ones whose uses are all over are forgotten, so the map doesn't grow with everyone who ever clicked. */
const SWEEP_AT = 1_000;

/** Count a use, unless the limit is reached. Returns null if it may go ahead, or when it can be used again. */
export function takeBurst(key: string, limit: BurstLimit = DEFAULT_BURST, now = Date.now()): number | null {
  if (recent.size > SWEEP_AT) {
    for (const [other, uses] of recent) if (uses.every((usedAt) => now - usedAt >= limit.window)) recent.delete(other);
  }

  const uses = (recent.get(key) ?? []).filter((usedAt) => now - usedAt < limit.window);
  if (uses.length >= limit.uses) {
    recent.set(key, uses);
    // Free again once the oldest use leaves the window
    return uses[0]! + limit.window;
  }
  uses.push(now);
  recent.set(key, uses);
  return null;
}

/** Forget every use, like between tests. */
export const resetBursts = () => recent.clear();

/** When each user last used each command, button or select with a cooldown of its own, by its name or custom ID. */
const cooldowns = new Map<string, Map<string, number>>();

/** Start someone's cooldown for a command name or custom ID, unless they're still waiting. Returns null or when it can be used again. */
export function takeCooldown(key: string, userId: string, seconds: number, now = Date.now()): number | null {
  const used = cooldowns.get(key) ?? new Map<string, number>();
  cooldowns.set(key, used);
  const last = used.get(userId);
  if (last !== undefined && now < last + seconds * SECOND) return last + seconds * SECOND;
  used.set(userId, now);
  setTimeout(() => used.delete(userId), seconds * SECOND);
  return null;
}

/** Forget all cooldowns, like between the steps of a message preview, which use the same commands right after each other. */
export const resetCooldowns = () => cooldowns.clear();

/** Saying when something can be used again, from the time {@link takeBurst} or {@link takeCooldown} gave. */
export const waitMessage = (freeAt: number, t: Translate) =>
  t('system.cooldown.message', { remaining: time(Math.ceil(freeAt / SECOND), TimestampStyles.RelativeTime) });
