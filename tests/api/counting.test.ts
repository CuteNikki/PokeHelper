import { describe, expect, test } from 'bun:test';

import { asCountingSettings } from 'api/counting';
import { ApiError } from 'api/error';

const settings = (changes: Record<string, unknown> = {}) => ({
  enabled: true,
  channelId: '40000000000000004',
  maxLives: 3,
  regenerateLives: true,
  allowMath: false,
  milestoneReactions: true,
  publicLeaderboard: false,
  ...changes,
});

describe('asCountingSettings', () => {
  test('takes what the page sends, and copies only what it knows', () => {
    expect(asCountingSettings({ ...settings(), lastNumber: 1000 })).toEqual(settings() as ReturnType<typeof asCountingSettings>);
    expect(asCountingSettings(settings({ maxLives: null, channelId: null }))).toMatchObject({ maxLives: null, channelId: null });
  });

  test('refuses anything else', () => {
    const others = [null, {}, settings({ enabled: 1 }), settings({ channelId: 'general' }), settings({ maxLives: 2 }), settings({ maxLives: '3' })];
    for (const value of others) expect(() => asCountingSettings(value)).toThrow(new ApiError('invalid'));
  });
});
