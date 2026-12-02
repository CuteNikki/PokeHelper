import { describe, expect, test } from 'bun:test';

import { autoCloseStep } from 'utility/tickets/autoClose';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 2, 12);
const quietFor = (hours: number, warnedHoursAgo?: number) => ({
  lastActivityAt: new Date(NOW - hours * HOUR),
  warnedAt: warnedHoursAgo === undefined ? null : new Date(NOW - warnedHoursAgo * HOUR),
});

describe('autoCloseStep', () => {
  test('does nothing before the warning is due', () => {
    expect(autoCloseStep(quietFor(17), 24, NOW)).toBeNull();
  });

  test('warns a quarter of the time before closing', () => {
    expect(autoCloseStep(quietFor(18), 24, NOW)).toEqual({ step: 'warn', closesAt: new Date(NOW + 6 * HOUR) });
  });

  test('closes once the time is up after the warning', () => {
    expect(autoCloseStep(quietFor(24, 6), 24, NOW)).toEqual({ step: 'close' });
  });

  test('waits after a warning until the time is up', () => {
    expect(autoCloseStep(quietFor(20, 2), 24, NOW)).toBeNull();
  });

  test('warns a ticket that is overdue without a warning, and gives it the whole warning time', () => {
    expect(autoCloseStep(quietFor(30), 24, NOW)).toEqual({ step: 'warn', closesAt: new Date(NOW + 6 * HOUR) });
  });

  test('keeps a late warning for its whole time before closing', () => {
    expect(autoCloseStep(quietFor(32, 2), 24, NOW)).toBeNull();
    expect(autoCloseStep(quietFor(36, 6), 24, NOW)).toEqual({ step: 'close' });
  });
});
