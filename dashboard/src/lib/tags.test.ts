/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { asTagName } from './tags';

test('asTagName keeps a name the way the bot does while it is typed', () => {
  expect(asTagName('How To')).toBe('how-to');
  expect(asTagName('rules!?')).toBe('rules');
  expect(asTagName('regeln_für-2026')).toBe('regeln_für-2026');
  expect(asTagName('!!')).toBe('');
});
