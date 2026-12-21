import { expect, test } from 'bun:test';

import { statsNameOf } from '@/lib/stats-channels';

test('names fill in the number in the language and the role as it is, like the bot', () => {
  expect(statsNameOf('Mitglieder: {count}', 1234, null, 'de')).toBe('Mitglieder: 1.234');
  expect(statsNameOf('{role}: {count}', 2, '$&', 'en')).toBe('$&: 2');
});
