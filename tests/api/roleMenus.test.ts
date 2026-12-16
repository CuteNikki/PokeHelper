import { describe, expect, test } from 'bun:test';

import { ApiError } from 'api/error';
import { asRoleMenuSettings } from 'api/roleMenus';

const ROLE = '30000000000000003';
const CHANNEL = '40000000000000004';

const settings = (changes: Record<string, unknown> = {}) => ({
  name: 'Colors',
  title: null,
  description: 'Pick a color',
  channelId: CHANNEL,
  enabled: true,
  singleChoice: false,
  removeOnUnreact: true,
  requiredRoleIds: [ROLE],
  roles: [{ roleId: ROLE, emoji: '🔴' }],
  ...changes,
});

const manyIds = Array.from({ length: 21 }, (_, index) => String(BigInt(ROLE) + BigInt(index)));

describe('asRoleMenuSettings', () => {
  test('takes what the page sends, and copies only what it knows', () => {
    expect(asRoleMenuSettings({ ...settings(), messageId: CHANNEL, guildId: 'x' })).toEqual(settings());
  });

  test('takes a text with nothing in it as none, so the menu shows the default', () => {
    expect(asRoleMenuSettings(settings({ name: '', title: '  ', description: '\n' }))).toEqual(settings({ name: null, title: null, description: null }));
    expect(asRoleMenuSettings(settings({ title: ' Colors ' })).title).toBe('Colors');
  });

  test('refuses anything else', () => {
    const others = [
      null,
      {},
      settings({ name: 5 }),
      settings({ description: 'a'.repeat(4001) }),
      settings({ channelId: null }),
      settings({ channelId: 'general' }),
      settings({ enabled: 'yes' }),
      settings({ singleChoice: undefined }),
      settings({ requiredRoleIds: [ROLE, ROLE] }),
      settings({ requiredRoleIds: manyIds }),
      settings({ roles: [{ roleId: ROLE }] }),
      settings({ roles: [{ roleId: ROLE, emoji: 'a'.repeat(65) }] }),
      // A role has one button
      settings({
        roles: [
          { roleId: ROLE, emoji: '🔴' },
          { roleId: ROLE, emoji: '🔵' },
        ],
      }),
      settings({ roles: manyIds.map((roleId) => ({ roleId, emoji: '🔴' })) }),
    ];
    for (const value of others) expect(() => asRoleMenuSettings(value)).toThrow(new ApiError('invalid'));
  });
});
