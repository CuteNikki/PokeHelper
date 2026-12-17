import { describe, expect, test } from 'bun:test';

import { lockedEmoji, usableEmoji, withShownEmojis } from './locked-emojis';

const server = {
  emojis: [
    { id: '1', name: 'pika', animated: false, isLocked: true },
    { id: '2', name: 'eevee', animated: false, isLocked: false },
  ],
} as Parameters<typeof lockedEmoji>[1];

describe('locked emojis', () => {
  test('finds a locked server emoji only', () => {
    expect(lockedEmoji('<:pika:1>', server)?.name).toBe('pika');
    expect(lockedEmoji('<:eevee:2>', server)).toBeNull();
    expect(lockedEmoji('⭐', server)).toBeNull();
    expect(lockedEmoji(null, server)).toBeNull();
  });

  test('leaves a locked emoji out', () => {
    expect(usableEmoji('<:pika:1>', server)).toBeNull();
    expect(usableEmoji('<:eevee:2>', server)).toBe('<:eevee:2>');
  });

  test('shows locked emojis in a menu as unused stand-ins', () => {
    const roles = [
      { roleId: 'a', emoji: '<:pika:1>' },
      { roleId: 'b', emoji: '1️⃣' },
      { roleId: 'c', emoji: '<:eevee:2>' },
    ];
    expect(withShownEmojis(roles, server).map((role) => role.emoji)).toEqual(['2️⃣', '1️⃣', '<:eevee:2>']);
    const unlocked = roles.slice(1);
    expect(withShownEmojis(unlocked, server)).toBe(unlocked);
  });
});
