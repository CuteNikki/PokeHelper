import { beforeAll, describe, expect, test } from 'bun:test';

import type { LevelingRound, RoundUnit } from 'generated/prisma/client';
import { getTranslate, initI18Next } from 'utility/i18next';
import { boardOf, nextBoard } from 'utility/leveling/boards';
import {
  asRoundName,
  currentRound,
  endedRounds,
  findRound,
  isRoundLength,
  restartOf,
  roundKey,
  roundKind,
  roundName,
  sortRounds,
} from 'utility/leveling/rounds';

beforeAll(() => initI18Next());

const day = (date: string) => new Date(`${date}T00:00:00Z`);
const timed = (every: number, unit: RoundUnit, startedAt: string) => ({ every, unit, startedAt: day(startedAt) });
const round = (id: string, every: number, unit: RoundUnit, name: string | null = null) =>
  ({ id, every, unit, name, startedAt: day('2026-12-21'), createdAt: day('2026-12-01') }) as LevelingRound;

describe('endedRounds', () => {
  test('is none while the round goes on, up to its last moment', () => {
    expect(endedRounds(timed(3, 'days', '2026-12-21'), new Date('2026-12-23T23:59:59Z'))).toEqual([]);
    expect(endedRounds(timed(3, 'days', '2026-12-21'), day('2026-12-24'))).toEqual([{ from: day('2026-12-21'), to: day('2026-12-24') }]);
  });

  test('is each one since the last start when the bot was offline', () => {
    expect(endedRounds(timed(1, 'weeks', '2026-12-07'), new Date('2026-12-23T10:00:00Z'))).toEqual([
      { from: day('2026-12-07'), to: day('2026-12-14') },
      { from: day('2026-12-14'), to: day('2026-12-21') },
    ]);
  });

  test('months go by the calendar, also over a new year', () => {
    expect(endedRounds(timed(1, 'months', '2026-12-01'), day('2027-02-15'))).toEqual([
      { from: day('2026-12-01'), to: day('2027-01-01') },
      { from: day('2027-01-01'), to: day('2027-02-01') },
    ]);
    expect(currentRound(timed(3, 'months', '2026-11-01'), day('2026-12-22'))).toEqual({ from: day('2026-11-01'), to: day('2027-02-01') });
  });
});

test('currentRound is the one going on, also before the last one was ended', () => {
  expect(currentRound(timed(1, 'weeks', '2026-12-21'), new Date('2026-12-22T12:00:00Z'))).toEqual({ from: day('2026-12-21'), to: day('2026-12-28') });
  expect(currentRound(timed(1, 'weeks', '2026-12-21'), new Date('2026-12-28T00:03:00Z'))).toEqual({ from: day('2026-12-28'), to: day('2027-01-04') });
});

describe('restartOf', () => {
  const now = new Date('2026-12-23T15:00:00Z');

  test('keeps the start while the round would still go on', () => {
    expect(restartOf(timed(5, 'days', '2026-12-21'), now)).toEqual(day('2026-12-21'));
    // Weeks and months start with their first day
    expect(restartOf(timed(2, 'weeks', '2026-12-16'), now)).toEqual(day('2026-12-14'));
    expect(restartOf(timed(1, 'months', '2026-12-21'), now)).toEqual(day('2026-12-01'));
  });

  test('starts anew when it would be over', () => {
    expect(restartOf(timed(2, 'days', '2026-12-21'), now)).toEqual(day('2026-12-23'));
    expect(restartOf(timed(1, 'weeks', '2026-12-01'), now)).toEqual(day('2026-12-21'));
    expect(restartOf(timed(1, 'months', '2026-11-01'), now)).toEqual(day('2026-12-01'));
  });
});

test('isRoundLength takes whole numbers up to about a year', () => {
  for (const [every, unit] of [[1, 'days'], [365, 'days'], [52, 'weeks'], [12, 'months']] as const) expect(isRoundLength({ every, unit })).toBe(true); // prettier-ignore
  for (const [every, unit] of [[0, 'days'], [1.5, 'days'], [366, 'days'], [53, 'weeks'], [13, 'months'], [NaN, 'days']] as const) expect(isRoundLength({ every, unit })).toBe(false); // prettier-ignore
});

test('a round without a name goes by its length, in the language of whoever reads it', () => {
  const [en, de] = [getTranslate('en'), getTranslate('de')];
  expect(roundName(round('a', 1, 'weeks'), en)).toBe('Weekly');
  expect(roundName(round('a', 3, 'days'), en)).toBe('Every 3 days');
  expect(roundName(round('a', 1, 'months'), de)).toBe('Monatlich');
  expect(roundName(round('a', 3, 'days'), de)).toBe('Alle 3 Tage');
  expect(roundName(round('a', 3, 'days', 'Sprint'), de)).toBe('Sprint');
  expect(asRoundName('  Big \n race ')).toBe('Big race');
  expect(asRoundName('   ')).toBeNull();
});

test('only an unnamed week or month has the texts about weeks and months', () => {
  expect(roundKind(round('a', 1, 'weeks'))).toBe('weekly');
  expect(roundKind(round('a', 1, 'months'))).toBe('monthly');
  expect(roundKind(round('a', 2, 'weeks'))).toBe('round');
  expect(roundKind(round('a', 1, 'days'))).toBe('round');
  expect(roundKind(round('a', 1, 'weeks', 'Race'))).toBe('round');
});

describe('finding rounds', () => {
  const rounds = sortRounds([round('month', 1, 'months'), round('week', 1, 'weeks', 'Race'), round('days', 3, 'days'), round('week-2', 1, 'weeks')]);

  test('they are listed the shortest first', () => {
    expect(rounds.map(({ id }) => id)).toEqual(['days', 'week', 'week-2', 'month']);
  });

  test('by their ID, or by weekly and monthly like in old links, also once they have a name', () => {
    expect(findRound(rounds, 'week-2')?.id).toBe('week-2');
    expect(findRound(rounds, 'weekly')?.id).toBe('week');
    expect(findRound(rounds, 'monthly')?.id).toBe('month');
    expect(findRound(rounds, 'gone')).toBeUndefined();
    expect(rounds.map(({ id }) => roundKey(rounds, id))).toEqual(['days', 'weekly', 'week-2', 'monthly']);
  });

  test('the button cycles through all-time and each of them', () => {
    const seen = [null, ...rounds].map((board) => nextBoard(rounds, board)?.id ?? null);
    expect(seen).toEqual(['days', 'week', 'week-2', 'month', null]);
    expect(nextBoard([], null)).toBeNull();
    // One that's gone shows all-time
    expect(boardOf(rounds, 'gone')).toBeNull();
  });
});
