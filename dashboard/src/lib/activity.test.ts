import { describe, expect, test } from 'bun:test';

import { pickDay, queryOf, searchOf, timeOf } from '@/lib/activity';

const TODAY = '2026-12-22';
const days = { from: '2026-12-10', to: '2026-12-15' };

describe('pickDay', () => {
  test('changes one day and keeps the other', () => {
    expect(pickDay(days, 'from', '2026-12-12', TODAY)).toEqual({ from: '2026-12-12', to: '2026-12-15' });
    expect(pickDay(days, 'to', '2026-12-22', TODAY)).toEqual({ from: '2026-12-10', to: '2026-12-22' });
  });

  test('moves the other along when they would be the wrong way around', () => {
    expect(pickDay(days, 'from', '2026-12-20', TODAY)).toEqual({ from: '2026-12-20', to: '2026-12-20' });
    expect(pickDay(days, 'to', '2026-12-01', TODAY)).toEqual({ from: '2026-12-01', to: '2026-12-01' });
  });

  test('keeps them at most a year apart', () => {
    expect(pickDay(days, 'from', '2025-01-01', TODAY)).toEqual({ from: '2025-01-01', to: '2026-01-01' });
    expect(pickDay({ from: '2025-01-01', to: '2025-06-01' }, 'to', TODAY, TODAY)).toEqual({ from: '2025-12-22', to: TODAY });
  });

  test('waits while a day is typed or in the future', () => {
    for (const day of ['', '0002-12-10', '0202-12-10', '2026-12-23', '2026-13-01']) expect(pickDay(days, 'from', day, TODAY)).toBeNull();
  });
});

describe('the search of the address', () => {
  test('has only what is set', () => {
    expect(queryOf({ range: 'week', search: '', sort: null, page: 1, voicePage: 2 })).toBe('range=week&voicePage=2');
    expect(searchOf({ range: ['week', 'day'], page: undefined })).toBe('range=week');
  });

  test('is about a range or about days', () => {
    expect(timeOf({ range: 'week', first: '2026-12-16', last: TODAY })).toEqual({ range: 'week' });
    expect(timeOf({ range: null, first: '2026-12-16', last: TODAY })).toEqual({ from: '2026-12-16', to: TODAY });
  });
});
