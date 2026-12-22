import type { ActivityRange } from 'api/types';

import { STRETCH_GAP } from 'database/levelingTracking';

import type { XpResult } from 'generated/prisma/client';
import { DAY, HOUR, MINUTE } from 'utility/duration';
import { TRACKING_KEPT } from 'utility/leveling/tracking';

/** The ranges to pick from, and how each is counted: by the hour, which single messages are needed for, or by the day. */
export const ACTIVITY_RANGES: Record<ActivityRange, { stretch: 'hour' | 'day'; count: number }> = {
  day: { stretch: 'hour', count: 24 },
  threeDays: { stretch: 'hour', count: 72 },
  week: { stretch: 'day', count: 7 },
  month: { stretch: 'day', count: 30 },
};
/** The most days that are picked by hand, and up to how many of them are counted by the hour. */
export const MAX_ACTIVITY_DAYS = 366;
const HOURLY_DAYS = 3;

/** From its first moment up to the first one after it, in whole hours or days of UTC. */
export interface ActivitySpan {
  stretch: 'hour' | 'day';
  from: number;
  to: number;
}

const lengthOf = ({ stretch }: Pick<ActivitySpan, 'stretch'>) => (stretch === 'hour' ? HOUR : DAY);
const endOf = (time: number, length: number) => Math.floor(time / length) * length + length;

/** A range up to now, with the hour or day that's going on as its last. */
export function spanOfRange(range: ActivityRange, now: number): ActivitySpan {
  const { stretch, count } = ACTIVITY_RANGES[range];
  const to = endOf(now, lengthOf({ stretch }));
  return { stretch, from: to - count * lengthOf({ stretch }), to };
}

/** The time from one day through another, like `2026-12-22`, up to now at most, or null if there's no such time. */
export function spanOfDays(first: string, last: string, now: number): ActivitySpan | null {
  const [from, lastDay] = [first, last].map((day) => (/^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN)) as [number, number];
  const to = Math.min(lastDay + DAY, endOf(now, DAY));
  if (!(from < to) || to - from > MAX_ACTIVITY_DAYS * DAY) return null;
  const isHourly = to - from <= HOURLY_DAYS * DAY && from >= now - TRACKING_KEPT;
  return isHourly ? { stretch: 'hour', from, to: Math.min(to, endOf(now, HOUR)) } : { stretch: 'day', from, to };
}

/** When each hour or day of a time starts. */
export const startsOf = (span: ActivitySpan) =>
  Array.from({ length: (span.to - span.from) / lengthOf(span) }, (_, index) => span.from + index * lengthOf(span));

export interface VoiceStretch {
  channelId: string;
  from: number;
  to: number;
  minutes: number;
  result: XpResult;
  xp: number;
}

/** Stretches in voice, oldest first, with the ones that were only split at a full hour put back together. */
export function joinStretches(stretches: VoiceStretch[]): VoiceStretch[] {
  const joined: VoiceStretch[] = [];
  for (const stretch of stretches) {
    const last = joined.at(-1);
    const goesOn = last?.channelId === stretch.channelId && last.result === stretch.result && stretch.from - last.to <= STRETCH_GAP - MINUTE;
    if (goesOn) Object.assign(last, { to: stretch.to, minutes: last.minutes + stretch.minutes, xp: last.xp + stretch.xp });
    else joined.push({ ...stretch });
  }
  return joined;
}
