import { describe, expect, test } from 'bun:test';

import { asGiveawaySettings, settingsOf } from 'api/giveaways';

import { MAX_PLACE_PRIZES, MAX_RULE_ROLES, MAX_WINNERS, MIN_DURATION_MINUTES, type Giveaway } from 'database/giveaways';

const ROLE = '10000000000000002';
const OTHER_ROLE = '10000000000000003';

const settings = {
  prize: 'Shiny Charizard',
  description: 'Drawn live on stream!',
  host: null,
  winnerCount: 2,
  durationMinutes: 1440,
  endsAt: null,
  channelId: '10000000000000001',
  pingRoleId: null,
  requiredRoleIds: [ROLE],
  requireAllRoles: false,
  blockedRoleIds: [OTHER_ROLE],
  minLevel: 5,
  minMemberMinutes: null,
  minAccountMinutes: 10080,
  bonusRoles: [{ roleId: ROLE, bonus: 2 }],
  placePrizes: [{ name: 'Master Ball', count: 1 }],
  claimMinutes: null,
  winnerRoleId: null,
  dmWinners: true,
  reactionEmoji: null,
};

const roleIds = (count: number) => Array.from({ length: count }, (_, index) => String(10_000_000_000_000_010n + BigInt(index)));

describe('asGiveawaySettings', () => {
  test('takes what the page sends, without spaces around texts, and empty ones as none', () => {
    expect(asGiveawaySettings(settings)).toEqual(settings);
    const trimmed = asGiveawaySettings({ ...settings, prize: '  Shiny Charizard ', description: '   ', host: ' Team Rocket ' });
    expect(trimmed).toMatchObject({ prize: 'Shiny Charizard', description: null, host: 'Team Rocket' });
  });

  test('refuses an empty prize, and numbers outside what a giveaway can have', () => {
    for (const changed of [
      { prize: '  ' },
      { winnerCount: 0 },
      { winnerCount: MAX_WINNERS + 1 },
      { winnerCount: 1.5 },
      { durationMinutes: MIN_DURATION_MINUTES - 1 },
      { minLevel: 0 },
      { minAccountMinutes: '60' },
    ]) {
      expect(() => asGiveawaySettings({ ...settings, ...changed })).toThrow();
    }
  });

  test('refuses the same role twice in a list, and more roles or prizes than allowed', () => {
    for (const changed of [
      { requiredRoleIds: [ROLE, ROLE] },
      { blockedRoleIds: roleIds(MAX_RULE_ROLES + 1) },
      { bonusRoles: [settings.bonusRoles[0], { roleId: ROLE, bonus: 1 }] },
      { placePrizes: Array.from({ length: MAX_PLACE_PRIZES + 1 }, () => ({ name: 'Poke Ball', count: 1 })) },
      { placePrizes: [{ name: ' ', count: 1 }] },
    ]) {
      expect(() => asGiveawaySettings({ ...settings, ...changed })).toThrow();
    }
  });
});

describe('settingsOf', () => {
  test('splits the roles by kind and gives the end as a time', () => {
    const endsAt = new Date('2026-12-24T18:00:00Z');
    const giveaway = {
      ...settings,
      endsAt,
      roles: [
        { roleId: ROLE, kind: 'required', bonus: 0 },
        { roleId: OTHER_ROLE, kind: 'blocked', bonus: 0 },
        { roleId: ROLE, kind: 'bonus', bonus: 2 },
      ],
      prizes: [{ name: 'Master Ball', count: 1 }],
    } as unknown as Giveaway;
    expect(settingsOf(giveaway)).toEqual({ ...settings, endsAt: endsAt.getTime() });
  });
});
