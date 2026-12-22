import { describe, expect, test } from 'bun:test';

import { DAY, HOUR, MINUTE } from 'utility/duration';
import { joinStretches, spanOfDays, spanOfRange, startsOf, type VoiceStretch } from 'utility/leveling/activity';

const now = Date.parse('2026-12-22T21:23:45Z');
const at = (time: string) => Date.parse(`${time}Z`);

describe('spanOfRange', () => {
  test('goes by the hour for up to 3 days, with the one going on', () => {
    expect(spanOfRange('day', now)).toEqual({ stretch: 'hour', from: at('2026-12-21T22:00'), to: at('2026-12-22T22:00') });
    expect(startsOf(spanOfRange('threeDays', now))).toHaveLength(72);
  });

  test('goes by whole days for more, with today', () => {
    expect(spanOfRange('week', now)).toEqual({ stretch: 'day', from: at('2026-12-16T00:00'), to: at('2026-12-23T00:00') });
    expect(startsOf(spanOfRange('month', now)).at(-1)).toBe(at('2026-12-22T00:00'));
  });
});

describe('spanOfDays', () => {
  test('has both days, today up to now', () => {
    expect(spanOfDays('2026-12-10', '2026-12-11', now)).toEqual({ stretch: 'hour', from: at('2026-12-10T00:00'), to: at('2026-12-12T00:00') });
    expect(spanOfDays('2026-12-22', '2026-12-22', now)).toEqual({ stretch: 'hour', from: at('2026-12-22T00:00'), to: at('2026-12-22T22:00') });
    expect(spanOfDays('2026-12-01', '2026-12-31', now)).toEqual({ stretch: 'day', from: at('2026-12-01T00:00'), to: at('2026-12-23T00:00') });
  });

  test('goes by the day where single messages are gone', () => {
    expect(spanOfDays('2026-01-01', '2026-01-01', now)?.stretch).toBe('day');
  });

  test("takes nothing that isn't a time", () => {
    const others = [
      ['2026-12-11', '2026-12-10'],
      ['2026-12-23', '2026-12-24'],
      ['2024-01-01', '2026-01-01'],
      ['2026-13-01', '2026-12-10'],
      ['', '2026-12-10'],
      ['2026-12-10T00:00', '2026-12-10'],
    ] as const;
    for (const [first, last] of others) expect(spanOfDays(first, last, now)).toBeNull();
  });
});

describe('joinStretches', () => {
  const stretch = (from: number, minutes: number, changes: Partial<VoiceStretch> = {}): VoiceStretch => ({
    channelId: 'lounge',
    from,
    to: from + minutes * MINUTE,
    minutes,
    result: 'counted',
    xp: minutes * 20,
    ...changes,
  });
  const start = at('2026-12-22T18:40');

  test('puts together what was split at the full hour', () => {
    const split = [stretch(start, 20), stretch(start + 20 * MINUTE + 300, 60), stretch(start + 80 * MINUTE, 5)];
    expect(joinStretches(split)).toEqual([{ ...stretch(start, 85), to: start + 85 * MINUTE }]);
    // What was given stays as it was
    expect(split[0]?.minutes).toBe(20);
  });

  test('keeps apart what was after a break, somewhere else or had another result', () => {
    const apart = [
      stretch(start, 10),
      stretch(start + HOUR, 10),
      stretch(start + HOUR + 10 * MINUTE, 10, { channelId: 'music' }),
      stretch(start + HOUR + 20 * MINUTE, 10, { channelId: 'music', result: 'alone', xp: 0 }),
      stretch(start + DAY, 10, { channelId: 'music', result: 'alone', xp: 0 }),
    ];
    expect(joinStretches(apart)).toEqual(apart);
  });
});
