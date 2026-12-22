import { expect, test } from 'bun:test';

import { dayAfter } from '@/lib/me-format';

test('the day after goes by the calendar', () => {
  expect(dayAfter('2026-12-22')).toBe('2026-12-23');
  expect(dayAfter('2026-12-31')).toBe('2027-01-01');
  expect(dayAfter('2028-02-28')).toBe('2028-02-29');
  // The day the clocks go back in Berlin, which is 25 hours long
  expect(dayAfter('2026-10-25')).toBe('2026-10-26');
});
