import { describe, expect, test } from 'bun:test';

import { progressOf } from 'api/leaderboard';

describe('progressOf', () => {
  test('says the level and how far it is to the next one', () => {
    expect(progressOf(0)).toEqual({ level: 0, progress: 0 });
    // Level 1 starts at 100 XP and level 2 at 400
    expect(progressOf(100)).toEqual({ level: 1, progress: 0 });
    expect(progressOf(250)).toEqual({ level: 1, progress: 0.5 });
    expect(progressOf(399).level).toBe(1);
    expect(progressOf(400)).toEqual({ level: 2, progress: 0 });
  });
});
