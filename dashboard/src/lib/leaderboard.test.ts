/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { addressOf, asAddress, countingHref, leaderboardHref, typedAddress } from './leaderboard';

describe('a short address as it is typed', () => {
  test('has only what one can have, with spaces as -', () => {
    expect(typedAddress('Pokémon  Lab!')).toBe('pokemon-lab');
    expect(typedAddress('-_town')).toBe('town');
  });

  test('may end in a - while more is typed, but is not sent with it', () => {
    expect(typedAddress('pallet ')).toBe('pallet-');
    expect(asAddress('pallet ')).toBe('pallet');
  });
});

test("links go by the short address, or the server's ID without one", () => {
  expect(leaderboardHref(addressOf({ id: '1', address: 'pallet-town' }), { period: 'weekly' })).toBe('/leaderboard/pallet-town?period=weekly');
  expect(countingHref(addressOf({ id: '1', address: null }), 2)).toBe('/leaderboard/1/counting?page=2');
});
