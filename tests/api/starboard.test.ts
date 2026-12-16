import { describe, expect, test } from 'bun:test';

import { asStarboardSettings } from 'api/starboard';

const settings = { enabled: true, channelId: null, emoji: '⭐', threshold: 3, ignoredChannels: ['10000000000000001'] };

describe('asStarboardSettings', () => {
  test('takes what the page sends', () => expect(asStarboardSettings(settings)).toEqual(settings));

  test('refuses numbers, emoji and channels that make no sense', () => {
    for (const wrong of [
      { threshold: 0 },
      { threshold: 2.5 },
      { threshold: 101 },
      { threshold: '3' },
      { emoji: null },
      { channelId: 'x' },
      { ignoredChannels: ['x'] },
    ]) {
      expect(() => asStarboardSettings({ ...settings, ...wrong })).toThrow();
    }
  });
});
