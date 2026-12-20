import { expect, test } from 'bun:test';

import { monthsOf, withoutYear } from './headings';

test('changelog entries are grouped by month in English and German, and whole months are their own group', () => {
  expect(monthsOf(['December 20, 2026', 'December 1, 2026', 'November 29, 2026', 'August 2026'])).toEqual([
    { name: 'December 2026', titles: ['December 20, 2026', 'December 1, 2026'] },
    { name: 'November 2026', titles: ['November 29, 2026'] },
    { name: 'August 2026', titles: ['August 2026'] },
  ]);
  expect(monthsOf(['20. Dezember 2026', '1. Dezember 2026', 'Juli 2025'])).toEqual([
    { name: 'Dezember 2026', titles: ['20. Dezember 2026', '1. Dezember 2026'] },
    { name: 'Juli 2025', titles: ['Juli 2025'] },
  ]);
});

test('days are listed without their year', () => {
  expect(withoutYear('December 20, 2026')).toBe('December 20');
  expect(withoutYear('20. Dezember 2026')).toBe('20. Dezember');
});
