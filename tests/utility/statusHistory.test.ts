import { describe, expect, test } from 'bun:test';

import { MINUTE } from 'utility/duration';
import { stretches } from 'utility/statusHistory';

const FROM = Date.UTC(2026, 11, 17, 12, 0);
const STEP = 10 * MINUTE;
const count = (stretch: number, minutes: number) => ({ start: new Date(FROM + stretch * STEP), minutes, ping: 100 });
const minutesOf = (result: ReturnType<typeof stretches>) => result.map(({ online, tracked }) => [online, tracked]);

describe('stretches', () => {
  test("only count the minutes that are over in the one that's going on", () => {
    expect(minutesOf(stretches([count(0, 10), count(1, 3)], FROM, STEP, FROM, FROM + STEP + 3 * MINUTE))).toEqual([
      [10, 10],
      [3, 3],
    ]);
  });

  test('show a minute without a sample as offline', () => {
    expect(minutesOf(stretches([count(0, 9)], FROM, STEP, FROM, FROM + STEP))).toEqual([[9, 10]]);
  });

  test('track nothing before the first sample', () => {
    const until = FROM + 2 * STEP;
    expect(minutesOf(stretches([count(1, 6)], FROM, STEP, FROM + STEP + 4 * MINUTE, until))).toEqual([
      [0, 0],
      [6, 6],
    ]);
    expect(minutesOf(stretches([], FROM, STEP, null, until))).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });
});
