import type { UsageKind } from 'generated/prisma/client';

import { addUsage, forgetOldUsage, type MemberUsageCount, type UsageCount } from 'database/usage';

import { DAY, HOUR } from 'utility/duration';
import { logger } from 'utility/logger';

/** What direct messages are counted as, in place of a server. */
export const DIRECT_MESSAGES = '@me';
/** How long the hours are kept, after which only the days are. */
const HOURS_KEPT = 30 * DAY;
/** How long who used what is kept. */
const MEMBERS_KEPT = 90 * DAY;
/** The longest name kept, so a strange custom ID can't fill the table. */
const MAX_NAME_LENGTH = 100;
/** How many different counts wait at most, past which more are dropped until they're saved, so a failing database can't fill the memory. */
const MAX_WAITING = 100_000;

const SEPARATOR = '\u0000';

// Counted here first and saved together every few seconds, so a busy server isn't a write for every click
const waitingHours = new Map<string, number>();
const waitingMembers = new Map<string, number>();

const startOf = (time: number, length: number) => new Date(Math.floor(time / length) * length);

function add(counts: Map<string, number>, key: string, count = 1) {
  if (!counts.has(key) && counts.size >= MAX_WAITING) return;
  counts.set(key, (counts.get(key) ?? 0) + count);
}

interface Usage {
  /** The server, or null for direct messages. */
  guildId: string | null;
  kind: UsageKind;
  name: string;
  /** Who did it, for what members do with the bot. */
  userId?: string;
}

/** Count that something happened just now. */
export function countUsage({ guildId, kind, name, userId }: Usage, now = Date.now()) {
  const server = guildId ?? DIRECT_MESSAGES;
  const shortName = name.slice(0, MAX_NAME_LENGTH);
  add(waitingHours, [server, startOf(now, HOUR).toISOString(), kind, shortName].join(SEPARATOR));
  if (userId) add(waitingMembers, [server, userId, startOf(now, DAY).toISOString(), kind, shortName].join(SEPARATOR));
}

/** Save what was counted since last time. When it fails, it's kept to be tried again. */
export async function flushUsage() {
  if (waitingHours.size === 0 && waitingMembers.size === 0) return;
  const hourEntries = [...waitingHours];
  const memberEntries = [...waitingMembers];
  waitingHours.clear();
  waitingMembers.clear();

  const hours: UsageCount[] = hourEntries.map(([key, count]) => {
    const [guildId, at, kind, name] = key.split(SEPARATOR) as [string, string, UsageKind, string];
    return { guildId, at: new Date(at), kind, name, count };
  });
  // The days are the hours added up
  const dayCounts = new Map<string, number>();
  for (const { guildId, at, kind, name, count } of hours)
    add(dayCounts, [guildId, startOf(at.getTime(), DAY).toISOString(), kind, name].join(SEPARATOR), count);
  const days: UsageCount[] = [...dayCounts].map(([key, count]) => {
    const [guildId, at, kind, name] = key.split(SEPARATOR) as [string, string, UsageKind, string];
    return { guildId, at: new Date(at), kind, name, count };
  });
  const members: MemberUsageCount[] = memberEntries.map(([key, count]) => {
    const [guildId, userId, at, kind, name] = key.split(SEPARATOR) as [string, string, string, UsageKind, string];
    return { guildId, userId, at: new Date(at), kind, name, count };
  });

  try {
    await addUsage(hours, days, members);
  } catch (error) {
    logger.warn(error, 'Failed to save the usage counts, trying again later');
    for (const [key, count] of hourEntries) add(waitingHours, key, count);
    for (const [key, count] of memberEntries) add(waitingMembers, key, count);
  }
}

/** Forget the hours and who used what once they're older than they're kept. */
export const runUsageCleanup = (now = Date.now()) => forgetOldUsage(new Date(now - HOURS_KEPT), new Date(now - MEMBERS_KEPT));
