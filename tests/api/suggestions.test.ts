import { describe, expect, test } from 'bun:test';

import { asSuggestionSettings } from 'api/suggestions';

const settings = {
  enabled: true,
  channelId: null,
  threads: true,
  anonymous: false,
  dmAuthor: true,
  staffRoles: ['10000000000000001'],
  limitCount: 5,
  limitHours: 24,
};

describe('asSuggestionSettings', () => {
  test('takes what the page sends, also no limit', () => {
    expect(asSuggestionSettings(settings)).toEqual(settings);
    expect(asSuggestionSettings({ ...settings, limitCount: null }).limitCount).toBeNull();
  });

  test('refuses limits and roles that make no sense', () => {
    const roles = Array.from({ length: 11 }, (_, index) => String(10000000000000001n + BigInt(index)));
    for (const wrong of [{ limitCount: 4 }, { limitHours: 2 }, { limitHours: null }, { staffRoles: roles }, { threads: 'yes' }]) {
      expect(() => asSuggestionSettings({ ...settings, ...wrong })).toThrow();
    }
  });
});
