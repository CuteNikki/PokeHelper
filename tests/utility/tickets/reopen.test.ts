import { expect, test } from 'bun:test';

import { isWithClosed } from 'utility/tickets/actions';

test('a reopened ticket only moves back from the category closed ones go to', () => {
  expect(isWithClosed('closed', 'closed')).toBe(true);
  expect(isWithClosed('elsewhere', 'closed')).toBe(false);
  expect(isWithClosed(null, 'closed')).toBe(false);
  // Nothing was moved when it was closed, so it stays where it is, also outside any category
  expect(isWithClosed(null, null)).toBe(false);
});
