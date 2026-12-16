import { describe, expect, test } from 'bun:test';

import { asStickySettings } from 'api/sticky';

import { MAX_STICKIES } from 'database/sticky';

import { MAX_STICKY_LENGTH } from 'utility/sticky';

const sticky = { channelId: '10000000000000001', text: 'Stay on topic, please.' };
const settings = { enabled: true, stickies: [sticky] };

describe('asStickySettings', () => {
  test('takes what the page sends, without spaces around the text', () => {
    expect(asStickySettings(settings)).toEqual(settings);
    expect(asStickySettings({ ...settings, stickies: [{ ...sticky, text: '  Hi \n' }] }).stickies[0]?.text).toBe('Hi');
  });

  test('refuses one without a channel or text, a text that is too long, and the same channel twice', () => {
    for (const stickies of [
      [{ ...sticky, channelId: '' }],
      [{ ...sticky, text: '   ' }],
      [{ ...sticky, text: 'x'.repeat(MAX_STICKY_LENGTH + 1) }],
      [sticky, { ...sticky, text: 'Another' }],
    ]) {
      expect(() => asStickySettings({ ...settings, stickies })).toThrow();
    }
  });

  test('refuses more than a server can have', () => {
    const stickies = Array.from({ length: MAX_STICKIES + 1 }, (_, index) => ({ ...sticky, channelId: String(10_000_000_000_000_001n + BigInt(index)) }));
    expect(() => asStickySettings({ ...settings, stickies })).toThrow();
  });
});
