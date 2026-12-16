import { describe, expect, test } from 'bun:test';

import { countingChanges, type CountingOptions } from 'utility/counting/settings';

const NOW = '50000000000000005';
const before: CountingOptions = {
  enabled: true,
  channelId: '40000000000000004',
  maxLives: 3,
  regenerateLives: false,
  allowMath: false,
  milestoneReactions: false,
  publicLeaderboard: false,
};

describe('countingChanges', () => {
  test('changes nothing else about the game for a simple option', () => {
    expect(countingChanges(before, { allowMath: true }, NOW)).toEqual({ allowMath: true });
  });

  test('leaves the game alone when everything is saved as it was', () => {
    expect(countingChanges(before, before, NOW)).toEqual(before);
  });

  test('checks from now on when it is turned on, but not when it is turned off', () => {
    expect(countingChanges({ ...before, enabled: false }, { enabled: true }, NOW)).toEqual({ enabled: true, lastCheckedMessageId: NOW });
    expect(countingChanges(before, { enabled: false }, NOW)).toEqual({ enabled: false });
  });

  test('starts from now in another channel, without links to the old one', () => {
    const channelId = '40000000000000009';
    expect(countingChanges(before, { channelId }, NOW)).toEqual({
      channelId,
      lastCheckedMessageId: NOW,
      lastNumberMessageId: null,
      highestNumberMessageId: null,
    });
  });

  test('refills the lives when their number changes', () => {
    expect(countingChanges(before, { maxLives: 5 }, NOW)).toEqual({ maxLives: 5, livesLeft: 5 });
    expect(countingChanges(before, { maxLives: null }, NOW)).toEqual({ maxLives: null, livesLeft: 0 });
  });
});
