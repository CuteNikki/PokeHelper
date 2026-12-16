import { describe, expect, test } from 'bun:test';

import { asTempVoiceSettings } from 'api/tempVoice';

const creator = { id: 'a', enabled: true, channelId: '10000000000000001', categoryId: null, prefix: '🔊 ' };
const settings = { enabled: true, creators: [creator] };

describe('asTempVoiceSettings', () => {
  test('takes what the page sends, with the space at the end of a prefix', () => expect(asTempVoiceSettings(settings)).toEqual(settings));

  test('refuses a join channel without a voice channel, and the same one twice', () => {
    for (const creators of [
      [{ ...creator, channelId: '' }],
      [creator, { ...creator, id: 'b' }],
      [creator, { ...creator, channelId: '10000000000000002' }],
      [{ ...creator, prefix: 'x'.repeat(21) }],
    ]) {
      expect(() => asTempVoiceSettings({ ...settings, creators })).toThrow();
    }
  });

  test('refuses more than there can be', () => {
    const creators = Array.from({ length: 11 }, (_, index) => ({ ...creator, id: String(index), channelId: String(10_000_000_000_000_001n + BigInt(index)) }));
    expect(() => asTempVoiceSettings({ ...settings, creators })).toThrow();
  });
});
