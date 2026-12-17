/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { levelOf, pingOf, roundUptime, uptimeOf } from './status-history';

const stretch = (online: number, tracked: number, ping: number | null = null) => ({ start: '2026-12-17T00:00:00.000Z', online, tracked, ping });

describe('uptimeOf', () => {
  test('counts minutes over all the stretches', () => {
    expect(uptimeOf([stretch(1440, 1440), stretch(0, 1440)])).toBe(0.5);
  });
  test('knows nothing about stretches before the history began', () => {
    expect(uptimeOf([stretch(0, 0)])).toBeNull();
    expect(uptimeOf([stretch(0, 0), stretch(60, 60)])).toBe(1);
  });
});

describe('levelOf', () => {
  test('lets a restart pass as online', () => {
    expect(levelOf(stretch(1438, 1440))).toBe('up');
    expect(levelOf(stretch(1400, 1440))).toBe('short');
    expect(levelOf(stretch(600, 1440))).toBe('long');
    expect(levelOf(stretch(0, 0))).toBe('none');
  });
});

describe('roundUptime', () => {
  test('never shows a day with a minute offline as everything', () => {
    expect(roundUptime(1439 / 1440)).toBe(0.9993);
  });
  test('never shows a day with a minute online as nothing', () => {
    expect(roundUptime(1 / 100_000)).toBe(0.0001);
    expect(roundUptime(0)).toBe(0);
  });
});

describe('pingOf', () => {
  test('weighs each stretch by how long it was online', () => {
    expect(pingOf([stretch(9, 10, 40), stretch(1, 10, 140), stretch(0, 10)])).toEqual({ average: 50, highest: 140 });
  });
  test('is unknown without a measured minute', () => {
    expect(pingOf([stretch(0, 10), stretch(5, 10)])).toBeNull();
  });
});
