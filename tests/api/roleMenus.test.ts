import { describe, expect, test } from 'bun:test';

import { ApiError } from 'api/error';
import { asRoleMenuSettings } from 'api/roleMenus';

import { defaultPanelContent } from 'utility/tickets/content';
import { defaultRoleMenuContent } from 'utility/roleMenuContent';

const ROLE = '30000000000000003';
const CHANNEL = '40000000000000004';

const settings = (changes: Record<string, unknown> = {}) => ({
  name: 'Colors',
  message: defaultRoleMenuContent('buttons'),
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
  const take = (value: unknown) => asRoleMenuSettings(value, 'buttons');

  test('has buttons only in the message of a menu with buttons', () => {
    const reactions = settings({ message: defaultRoleMenuContent('reactions') });
    expect(asRoleMenuSettings(reactions, 'reactions')).toEqual(reactions as never);
    expect(() => take(reactions)).toThrow(new ApiError('invalid'));
    expect(() => asRoleMenuSettings(settings(), 'reactions')).toThrow(new ApiError('invalid'));
  });

  test('takes what the page sends, and copies only what it knows', () => {
    expect(take({ ...settings(), messageId: CHANNEL, guildId: 'x' })).toEqual(settings());
  });

  test('takes a name with nothing in it as none', () => {
    expect(take(settings({ name: ' ' })).name).toBeNull();
  });

  test('refuses anything else', () => {
    const others = [
      null,
      {},
      settings({ name: 5 }),
      settings({ message: undefined }),
      settings({ message: { parts: [] } }),
      settings({ message: defaultPanelContent() }),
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
    for (const value of others) expect(() => take(value)).toThrow(new ApiError('invalid'));
  });
});
