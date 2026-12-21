import { expect, test } from 'bun:test';

import { emojiImage, type Names } from '@/lib/discord/markdown';

const names: Names = { users: {}, channels: {}, roles: {}, commands: {}, emojis: {}, locale: 'en-US', timeZone: 'UTC' };

test('server emojis keep their whole name in every way they are written', () => {
  for (const written of ['<:apple:123>', 'apple:123']) expect(emojiImage(written, names)).toContain('alt=":apple:"');
  expect(emojiImage('<a:apple:123>', names)).toContain('123.gif');
  expect(emojiImage('apple:123', names)).toContain('123.png');
});
