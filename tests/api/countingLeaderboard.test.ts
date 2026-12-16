import { describe, expect, test } from 'bun:test';

import { type RankedCounting, rankCountings } from 'api/countingLeaderboard';

const counting = (guildId: string, changes: Partial<RankedCounting> = {}): RankedCounting => ({
  guildId,
  maxLives: null,
  lastNumber: 0,
  lastNumberAt: null,
  highestNumber: 0,
  highestNumberAt: null,
  counted: 0,
  ...changes,
});
const ids = (ranked: ReturnType<typeof rankCountings>) => ranked.map((entry) => entry.counting.guildId);

describe('rankCountings', () => {
  const servers = [
    counting('a', { highestNumber: 100, lastNumber: 4, counted: 900 }),
    counting('b', { highestNumber: 500, lastNumber: 2, counted: 700 }),
    counting('c'),
  ];

  test('goes by what the board is about, without servers that have nothing there', () => {
    expect(ids(rankCountings(servers, 'highest'))).toEqual(['b', 'a']);
    expect(ids(rankCountings(servers, 'current'))).toEqual(['a', 'b']);
    expect(ids(rankCountings(servers, 'counted'))).toEqual(['a', 'b']);
  });

  test('puts whoever got there first ahead, and is always in the same order', () => {
    const late = counting('a', { highestNumber: 100, highestNumberAt: new Date(2000) });
    const early = counting('b', { highestNumber: 100, highestNumberAt: new Date(1000) });
    const unknown = counting('c', { highestNumber: 100 });
    expect(ids(rankCountings([unknown, late, early], 'highest'))).toEqual(['b', 'a', 'c']);
    expect(ids(rankCountings([counting('z', { counted: 5 }), counting('y', { counted: 5 })], 'counted'))).toEqual(['y', 'z']);
  });
});
