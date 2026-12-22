/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { isRoundLength, timeLeft } from './rounds';

const HOUR = 60 * 60 * 1000;

test('what is left is in days, and in hours near the end', () => {
  expect(timeLeft(75 * HOUR, 0)).toEqual({ unit: 'days', count: 3 });
  expect(timeLeft(48 * HOUR, 0)).toEqual({ unit: 'days', count: 2 });
  expect(timeLeft(46.5 * HOUR, 0)).toEqual({ unit: 'hours', count: 47 });
  // Over, but not ended by the bot yet
  expect(timeLeft(0, HOUR)).toEqual({ unit: 'hours', count: 0 });
});

test('a length is a whole number up to the most of its unit', () => {
  const limits = { rounds: 5, name: 32, length: { days: 365, weeks: 52, months: 12 } };
  expect(isRoundLength({ every: 12, unit: 'months' }, limits)).toBe(true);
  for (const every of [0, 1.5, 13, NaN]) expect(isRoundLength({ every, unit: 'months' }, limits)).toBe(false);
});
