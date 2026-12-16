import { describe, expect, test } from 'bun:test';

import { ApiError } from 'api/error';
import { asLevelingSettings } from 'api/leveling';

const ROLE = '30000000000000003';
const CHANNEL = '40000000000000004';

const settings = (changes: Record<string, unknown> = {}) => ({
  enabled: true,
  voiceXp: true,
  publicLeaderboard: false,
  levelUpMessages: true,
  levelUpChannelId: null,
  rewards: [{ roleId: ROLE, level: 5 }],
  channelMultipliers: [{ id: CHANNEL, multiplier: 1.5 }],
  roleMultipliers: [],
  winnersChannelId: CHANNEL,
  weeklyReward: ROLE,
  weeklyResetMessages: true,
  monthlyReward: null,
  monthlyResetMessages: false,
  ignoredChannels: [CHANNEL],
  enabledChannels: [],
  ignoredRoles: [],
  enabledRoles: [ROLE],
  ...changes,
});

describe('asLevelingSettings', () => {
  test('takes what the page sends, and copies only what it knows', () => {
    expect(asLevelingSettings({ ...settings(), guildId: 'x' })).toEqual(settings() as ReturnType<typeof asLevelingSettings>);
  });

  test('refuses anything else', () => {
    const others = [
      null,
      {},
      settings({ enabled: 'yes' }),
      settings({ levelUpChannelId: 'general' }),
      settings({ rewards: [{ roleId: ROLE, level: 0 }] }),
      settings({ rewards: [{ roleId: ROLE, level: 1.5 }] }),
      settings({ rewards: [{ roleId: ROLE, level: 1001 }] }),
      // A role is the reward for one level only
      settings({
        rewards: [
          { roleId: ROLE, level: 5 },
          { roleId: ROLE, level: 10 },
        ],
      }),
      settings({ channelMultipliers: [{ id: CHANNEL, multiplier: 0 }] }),
      settings({ channelMultipliers: [{ id: CHANNEL, multiplier: 11 }] }),
      settings({ channelMultipliers: [{ id: CHANNEL, multiplier: null }] }),
      settings({ roleMultipliers: Array.from({ length: 11 }, (_, index) => ({ id: String(BigInt(ROLE) + BigInt(index)), multiplier: 2 })) }),
      settings({ ignoredChannels: [CHANNEL, CHANNEL] }),
      settings({ ignoredRoles: Array.from({ length: 21 }, (_, index) => String(BigInt(ROLE) + BigInt(index))) }),
    ];
    for (const value of others) expect(() => asLevelingSettings(value)).toThrow(new ApiError('invalid'));
  });
});
