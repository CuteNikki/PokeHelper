import type { Client } from 'discord.js';

import type { StatusHistoryAnswer, StatusStretch } from 'api/types';

import { countSamples, firstSample, forgetSamplesBefore, recordSample, type SampleCount } from 'database/statusSamples';

import { DAY, MINUTE, SECOND } from 'utility/duration';
import { ownsGlobalWork } from 'utility/shards';

/**
 * The history on the website's status page. While connected, the bot notes its ping once a minute; a minute with no note is one it was
 * offline, whether stopped, restarting or cut off from Discord. Counted per day for the uptime, and in short stretches for the ping.
 */

/** How many days the page shows, and so how long samples are kept. */
export const HISTORY_DAYS = 90;
/** How far back the ping is shown. */
const RECENT = DAY;
/** How long each stretch of the recent ping is: short enough to see a restart, long enough to stay a calm line. */
const RECENT_STRETCH = 10 * MINUTE;
/** How long an answer is kept, as the page is asked for by every visitor and a sample only comes once a minute. */
const CACHE = 30 * SECOND;

const floorTo = (time: number, step: number) => Math.floor(time / step) * step;

/** The scheduled job, which runs more often than once a minute, so no minute is missed when a run comes a little late. */
export async function runStatusSampleJob(client: Client<true>) {
  // One process notes it for all of them, the one whose shard owns the bot's global work
  if (!ownsGlobalWork(client)) return;
  const now = Date.now();
  // -1 until the first heartbeat is answered
  await recordSample(new Date(floorTo(now, MINUTE)), client.ws.ping >= 0 ? Math.round(client.ws.ping) : null);
  await forgetSamplesBefore(new Date(floorTo(now, DAY) - (HISTORY_DAYS - 1) * DAY));
}

/**
 * Stretches of `step` from `from` until `until`, with how many of their minutes the bot was online, out of the minutes it was keeping
 * track: none before its first sample, and only those that are over in the stretch that's going on.
 */
export function stretches(counts: SampleCount[], from: number, step: number, first: number | null, until: number): StatusStretch[] {
  const byStart = new Map(counts.map((count) => [count.start.getTime(), count]));
  const result: StatusStretch[] = [];
  for (let start = from; start < until; start += step) {
    const begin = first === null ? until : Math.max(start, first);
    const end = Math.min(start + step, until);
    const count = byStart.get(start);
    const tracked = Math.max(0, Math.round((end - begin) / MINUTE));
    result.push({
      start: new Date(start).toISOString(),
      online: Math.min(count?.minutes ?? 0, tracked),
      tracked,
      ping: count?.ping ?? null,
    });
  }
  return result;
}

let cached: { at: number; answer: Promise<StatusHistoryAnswer> } | null = null;

async function describe(now: number): Promise<StatusHistoryAnswer> {
  // Without the minute going on, which would look like one offline until it's been noted
  const until = floorTo(now, MINUTE);
  const last = until - MINUTE;
  const daysFrom = floorTo(last, DAY) - (HISTORY_DAYS - 1) * DAY;
  const recentFrom = floorTo(last, RECENT_STRETCH) - RECENT + RECENT_STRETCH;
  const [first, days, recent] = await Promise.all([
    firstSample(),
    countSamples(new Date(daysFrom), new Date(until), DAY / SECOND),
    countSamples(new Date(recentFrom), new Date(until), RECENT_STRETCH / SECOND),
  ]);
  const firstAt = first?.getTime() ?? null;
  return {
    days: stretches(days, daysFrom, DAY, firstAt, until),
    recent: stretches(recent, recentFrom, RECENT_STRETCH, firstAt, until),
  };
}

/** GET /status/history: the uptime of each of the last days, and the ping over the last day. */
export function describeStatusHistory(): Promise<StatusHistoryAnswer> {
  const now = Date.now();
  if (!cached || now - cached.at > CACHE) {
    const answer = describe(now);
    cached = { at: now, answer };
    // Asked again next time, rather than answering with the failure until the cache runs out
    answer.catch(() => {
      if (cached?.answer === answer) cached = null;
    });
  }
  return cached.answer;
}
