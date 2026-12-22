import { describe, expect, test } from 'bun:test';

import { asLeaderboardAddress, isReservedAddress, MAX_ADDRESS_LENGTH, MIN_ADDRESS_LENGTH } from '../../src/utility/leaderboardAddress';

describe('asLeaderboardAddress', () => {
  test('keeps words of letters and numbers with a - between them, lowercase', () => {
    expect(asLeaderboardAddress(' Pallet-Town ')).toBe('pallet-town');
    expect(asLeaderboardAddress('kanto151')).toBe('kanto151');
  });

  test("refuses what wouldn't be a nice address", () => {
    for (const text of ['', '-town', 'town-', 'pallet--town', 'pallet town', 'pallet_town', 'stüble', 'a/b', '../x'])
      expect(asLeaderboardAddress(text)).toBeNull();
  });

  test('is neither too short nor too long', () => {
    expect(asLeaderboardAddress('a'.repeat(MIN_ADDRESS_LENGTH - 1))).toBeNull();
    expect(asLeaderboardAddress('a'.repeat(MIN_ADDRESS_LENGTH))).not.toBeNull();
    expect(asLeaderboardAddress('a'.repeat(MAX_ADDRESS_LENGTH))).not.toBeNull();
    expect(asLeaderboardAddress('a'.repeat(MAX_ADDRESS_LENGTH + 1))).toBeNull();
  });
});

test("the website's own pages and IDs of servers are reserved", () => {
  for (const address of ['leveling', 'counting', 'servers', '1240000000000000001']) expect(isReservedAddress(address)).toBe(true);
  for (const address of ['pallet-town', '151']) expect(isReservedAddress(address)).toBe(false);
});
