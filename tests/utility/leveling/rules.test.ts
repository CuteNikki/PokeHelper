import { describe, expect, test } from 'bun:test';

import {
  applyMultiplier,
  currentSpan,
  endedPeriods,
  endedSpan,
  getEarnedRewardRoles,
  getMultiplier,
  getVoiceEarners,
  ignoredBy,
  isResetDue,
  nextReset,
  startOfMonth,
  startOfWeek,
  voiceResult,
} from 'utility/leveling/rules';

const noFilters = { ignoredChannels: [], enabledChannels: [], ignoredRoles: [], enabledRoles: [] };
// A thread in #general, which is in the Chat category
const inThread = { channelIds: ['thread', 'general', 'chat-category'], roleIds: ['member'] };

describe('ignoredBy', () => {
  test('without filters everything earns XP', () => {
    expect(ignoredBy(noFilters, inThread)).toBe(null);
  });

  test('ignoring a channel also ignores its threads, and ignoring a category its channels', () => {
    expect(ignoredBy({ ...noFilters, ignoredChannels: ['general'] }, inThread)).toBe('channel');
    expect(ignoredBy({ ...noFilters, ignoredChannels: ['chat-category'] }, inThread)).toBe('channel');
    expect(ignoredBy({ ...noFilters, ignoredChannels: ['other'] }, inThread)).toBe(null);
  });

  test("only-these channels include their threads and a category's channels", () => {
    expect(ignoredBy({ ...noFilters, enabledChannels: ['general'] }, inThread)).toBe(null);
    expect(ignoredBy({ ...noFilters, enabledChannels: ['chat-category'] }, inThread)).toBe(null);
    expect(ignoredBy({ ...noFilters, enabledChannels: ['other'] }, inThread)).toBe('channel');
  });

  test('ignored roles win over only-these roles', () => {
    expect(ignoredBy({ ...noFilters, ignoredRoles: ['member'] }, inThread)).toBe('role');
    expect(ignoredBy({ ...noFilters, enabledRoles: ['member'] }, inThread)).toBe(null);
    expect(ignoredBy({ ...noFilters, enabledRoles: ['vip'] }, inThread)).toBe('role');
    expect(ignoredBy({ ...noFilters, enabledRoles: ['member'], ignoredRoles: ['member'] }, inThread)).toBe('role');
  });
});

describe('getMultiplier', () => {
  test('is 1 without any that apply', () => {
    expect(getMultiplier([{ targetId: 'other', multiplier: 3 }], inThread)).toBe(1);
  });

  test('takes the highest one and never stacks', () => {
    const multipliers = [
      { targetId: 'member', multiplier: 2 },
      { targetId: 'general', multiplier: 3 },
      { targetId: 'chat-category', multiplier: 1.5 },
    ];
    expect(getMultiplier(multipliers, inThread)).toBe(3);
  });

  test('a lower multiplier only applies when nothing higher does', () => {
    expect(getMultiplier([{ targetId: 'general', multiplier: 0.5 }], inThread)).toBe(0.5);
    expect(
      getMultiplier(
        [
          { targetId: 'general', multiplier: 0.5 },
          { targetId: 'member', multiplier: 2 },
        ],
        inThread,
      ),
    ).toBe(2);
  });
});

test('XP is rounded after multiplying', () => {
  expect(applyMultiplier(15, 1.5)).toBe(23);
  expect(applyMultiplier(25, 0.5)).toBe(13);
});

test('every reward up to the level is earned', () => {
  const rewards = [
    { level: 5, roleId: 'five' },
    { level: 10, roleId: 'ten' },
    { level: 20, roleId: 'twenty' },
  ];
  expect(getEarnedRewardRoles(rewards, 10)).toEqual(['five', 'ten']);
  expect(getEarnedRewardRoles(rewards, 4)).toEqual([]);
});

describe('the weekly reset', () => {
  test('weeks start on Monday 00:00 UTC', () => {
    expect(startOfWeek(new Date('2026-11-04T15:00:00Z'))).toEqual(new Date('2026-11-02T00:00:00Z'));
    expect(startOfWeek(new Date('2026-11-08T23:59:00Z'))).toEqual(new Date('2026-11-02T00:00:00Z'));
    expect(startOfWeek(new Date('2026-11-09T00:00:00Z'))).toEqual(new Date('2026-11-09T00:00:00Z'));
  });

  test('is due once a new week started, also when the bot was offline at Monday 00:00', () => {
    const wednesday = new Date('2026-11-04T15:00:00Z');
    expect(isResetDue('weekly', new Date('2026-11-02T00:00:05Z'), new Date('2026-01-01'), wednesday)).toBe(false);
    expect(isResetDue('weekly', new Date('2026-10-26T00:00:05Z'), new Date('2026-01-01'), wednesday)).toBe(true);
  });

  test('without a reset yet, counts from when leveling was set up', () => {
    const wednesday = new Date('2026-11-04T15:00:00Z');
    expect(isResetDue('weekly', null, new Date('2026-11-03T10:00:00Z'), wednesday)).toBe(false);
    expect(isResetDue('weekly', null, new Date('2026-10-20T10:00:00Z'), wednesday)).toBe(true);
  });
});

describe('the monthly reset', () => {
  test('months start on the 1st at 00:00 UTC', () => {
    expect(startOfMonth(new Date('2026-11-04T15:00:00Z'))).toEqual(new Date('2026-11-01T00:00:00Z'));
    expect(startOfMonth(new Date('2026-11-30T23:59:00Z'))).toEqual(new Date('2026-11-01T00:00:00Z'));
    expect(startOfMonth(new Date('2026-12-01T00:00:00Z'))).toEqual(new Date('2026-12-01T00:00:00Z'));
  });

  test('is due once a new month started, also when the bot was offline on the 1st', () => {
    const now = new Date('2026-11-04T15:00:00Z');
    expect(isResetDue('monthly', new Date('2026-11-01T00:00:05Z'), new Date('2026-01-01'), now)).toBe(false);
    expect(isResetDue('monthly', new Date('2026-10-01T00:00:05Z'), new Date('2026-01-01'), now)).toBe(true);
  });

  test('without a reset yet, counts from when leveling was set up', () => {
    const now = new Date('2026-11-04T15:00:00Z');
    expect(isResetDue('monthly', null, new Date('2026-11-03T10:00:00Z'), now)).toBe(false);
    expect(isResetDue('monthly', null, new Date('2026-10-20T10:00:00Z'), now)).toBe(true);
  });
});

describe('getVoiceEarners', () => {
  const listener = (id: string, extra: { bot?: boolean; deafened?: boolean } = {}) => ({ id, bot: false, deafened: false, ...extra });

  test('everyone who can hear earns XP when two or more can', () => {
    expect(getVoiceEarners([listener('a'), listener('b'), listener('c')])).toEqual(['a', 'b', 'c']);
  });

  test('nobody earns XP alone', () => {
    expect(getVoiceEarners([listener('a')])).toEqual([]);
    expect(getVoiceEarners([])).toEqual([]);
  });

  test("bots and deafened members don't earn XP or count as company", () => {
    expect(getVoiceEarners([listener('a'), listener('bot', { bot: true })])).toEqual([]);
    expect(getVoiceEarners([listener('a'), listener('b', { deafened: true })])).toEqual([]);
    expect(getVoiceEarners([listener('a'), listener('b'), listener('c', { deafened: true })])).toEqual(['a', 'b']);
  });
});

describe('nextReset', () => {
  test('is the next Monday', () => {
    expect(nextReset('weekly', new Date('2026-12-16T10:00:00Z'))).toEqual(new Date('2026-12-21T00:00:00Z'));
    expect(nextReset('weekly', new Date('2026-12-20T23:59:59Z'))).toEqual(new Date('2026-12-21T00:00:00Z'));
    // Right when one starts, it's the one after
    expect(nextReset('weekly', new Date('2026-12-21T00:00:00Z'))).toEqual(new Date('2026-12-28T00:00:00Z'));
  });

  test('is the next 1st, also over a new year', () => {
    expect(nextReset('monthly', new Date('2026-12-16T10:00:00Z'))).toEqual(new Date('2027-01-01T00:00:00Z'));
    expect(nextReset('monthly', new Date('2027-01-31T23:00:00Z'))).toEqual(new Date('2027-02-01T00:00:00Z'));
  });
});

describe('currentSpan', () => {
  test('is the week or month up to the next one, right from its first moment', () => {
    const monday = new Date('2026-12-28T00:00:00Z');
    expect(currentSpan('weekly', monday)).toEqual({ period: 'weekly', from: monday, to: new Date('2027-01-04T00:00:00Z') });
    expect(currentSpan('monthly', monday)).toEqual({
      period: 'monthly',
      from: new Date('2026-12-01T00:00:00Z'),
      to: new Date('2027-01-01T00:00:00Z'),
    });
  });
});

describe('endedSpan', () => {
  const createdAt = new Date('2026-01-01');
  // The reset runs a few minutes into the new week or month
  const lateReset = new Date('2026-12-28T00:12:00Z');

  test('is the week before, without what was earned since the new one started', () => {
    const span = { period: 'weekly' as const, from: new Date('2026-12-21T00:00:00Z'), to: new Date('2026-12-28T00:00:00Z') };
    expect(endedSpan('weekly', new Date('2026-12-21T00:14:00Z'), createdAt, lateReset)).toEqual(span);
    // Started over in the middle of it, when leveling was turned back on
    expect(endedSpan('weekly', new Date('2026-12-24T15:00:00Z'), createdAt, lateReset)).toEqual(span);
  });

  test('goes back to the last reset when some were missed', () => {
    const span = endedSpan('weekly', new Date('2026-12-07T00:05:00Z'), createdAt, lateReset);
    expect(span).toEqual({ period: 'weekly', from: new Date('2026-12-07T00:00:00Z'), to: new Date('2026-12-28T00:00:00Z') });
  });

  test('starts with the month of the setup when there was no reset yet', () => {
    const span = endedSpan('monthly', null, new Date('2026-12-10T10:00:00Z'), new Date('2027-01-01T00:03:00Z'));
    expect(span).toEqual({ period: 'monthly', from: new Date('2026-12-01T00:00:00Z'), to: new Date('2027-01-01T00:00:00Z') });
  });
});

describe('endedPeriods', () => {
  const createdAt = new Date('2026-01-01');
  const wednesday = new Date('2026-12-16T15:00:00Z');

  test('turned off and on in the same week, nothing starts over', () => {
    const lastReset = new Date('2026-12-14T00:00:05Z');
    expect(endedPeriods({ weeklyLastResetAt: lastReset, monthlyLastResetAt: new Date('2026-12-01T00:00:05Z'), createdAt }, wednesday)).toEqual([]);
  });

  test('a week that ended while off starts over, the month goes on', () => {
    const config = { weeklyLastResetAt: new Date('2026-12-07T00:00:05Z'), monthlyLastResetAt: new Date('2026-12-01T00:00:05Z'), createdAt };
    expect(endedPeriods(config, wednesday)).toEqual(['weekly']);
  });

  test('off since last month, both start over', () => {
    const lastReset = new Date('2026-11-23T00:00:05Z');
    expect(endedPeriods({ weeklyLastResetAt: lastReset, monthlyLastResetAt: lastReset, createdAt }, wednesday)).toEqual(['weekly', 'monthly']);
  });
});

describe('voiceResult', () => {
  const inLounge = { channelIds: ['lounge'], roleIds: ['member'] };
  const talking = { isAfkChannel: false, deafened: false, earns: true };

  test('counts for those who earn XP, and says why it does not for the others', () => {
    expect(voiceResult(noFilters, inLounge, talking)).toBe('counted');
    expect(voiceResult(noFilters, inLounge, { ...talking, earns: false })).toBe('alone');
    expect(voiceResult(noFilters, inLounge, { ...talking, deafened: true, earns: false })).toBe('deafened');
  });

  test("the AFK channel and the server's filters come first", () => {
    expect(voiceResult(noFilters, inLounge, { isAfkChannel: true, deafened: true, earns: false })).toBe('afk');
    expect(voiceResult({ ...noFilters, ignoredChannels: ['lounge'] }, inLounge, talking)).toBe('channel');
    expect(voiceResult({ ...noFilters, ignoredRoles: ['member'] }, inLounge, { ...talking, deafened: true })).toBe('role');
  });
});
