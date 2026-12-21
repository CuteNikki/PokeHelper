import { beforeAll, describe, expect, test } from 'bun:test';

import type { Guild } from 'discord.js';

import { getTranslate, initI18Next } from 'utility/i18next';
import { countFor, defaultStatsName, MAX_STATS_NAME_LENGTH, STATS_KINDS, statsNameOf } from 'utility/statsChannels';

beforeAll(async () => {
  await initI18Next();
});

describe('statsNameOf', () => {
  test('fills in the number in the language, and the role', () => {
    expect(statsNameOf('Members: {count}', 1234, null, getTranslate('en'))).toBe('Members: 1,234');
    expect(statsNameOf('Mitglieder: {count}', 1234, null, getTranslate('de'))).toBe('Mitglieder: 1.234');
    expect(statsNameOf('{role}: {count}', 5, 'Mods', getTranslate('en'))).toBe('Mods: 5');
  });

  test('takes a role name as it is, also one that looks like a replacement pattern', () => {
    expect(statsNameOf('{role}: {count}', 2, '$&', getTranslate('en'))).toBe('$&: 2');
  });

  test("is never longer than a channel's name can be", () => {
    expect(statsNameOf(`${'a'.repeat(MAX_STATS_NAME_LENGTH)} {count}`, 1, null, getTranslate('en'))).toHaveLength(MAX_STATS_NAME_LENGTH);
  });

  test('every kind starts with a name that shows its number', () => {
    for (const language of ['en', 'de']) {
      for (const kind of STATS_KINDS) expect(defaultStatsName(kind, getTranslate(language))).toContain('{count}');
    }
  });
});

describe('countFor', () => {
  const member = (bot: boolean) => ({ user: { bot } });
  const members = new Map([
    ['1', member(false)],
    ['2', member(false)],
    ['3', member(true)],
  ]);
  const guild = {
    memberCount: 3,
    premiumSubscriptionCount: 7,
    members: { cache: { filter: (keep: (entry: ReturnType<typeof member>) => boolean) => ({ size: [...members.values()].filter(keep).length }) } },
    roles: { cache: new Map([['mods', { members: { size: 2 } }]]) },
  } as unknown as Guild;

  test('counts members, humans, bots, boosts and a role', () => {
    expect(countFor(guild, 'members', null)).toBe(3);
    expect(countFor(guild, 'humans', null)).toBe(2);
    expect(countFor(guild, 'bots', null)).toBe(1);
    expect(countFor(guild, 'boosts', null)).toBe(7);
    expect(countFor(guild, 'role', 'mods')).toBe(2);
  });

  test("a role that's gone counts nobody", () => {
    expect(countFor(guild, 'role', 'gone')).toBe(0);
    expect(countFor(guild, 'role', null)).toBe(0);
  });
});
