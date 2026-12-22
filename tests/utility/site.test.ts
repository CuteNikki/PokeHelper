import { expect, test } from 'bun:test';

import { countingUrl, leaderboardUrl } from 'utility/site';

test('a leaderboard link opens on the round it was made for', () => {
  expect(leaderboardUrl('pallet-town')).toEndWith('/leaderboard/pallet-town');
  expect(leaderboardUrl('pallet-town', 'weekly')).toEndWith('/leaderboard/pallet-town?period=weekly');
  expect(countingUrl('pallet-town')).toEndWith('/leaderboard/pallet-town/counting');
});
