/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { withoutCustomEmoji } from './message';
import { nextEmoji, roleMenuProblem } from './role-menus';

describe('nextEmoji', () => {
  test('gives up to twenty roles different ones', () => {
    const roles: { roleId: string; emoji: string }[] = [];
    for (let index = 0; index < 20; index += 1) roles.push({ roleId: String(index), emoji: nextEmoji(roles) });
    expect(new Set(roles.map(({ emoji }) => emoji)).size).toBe(20);
  });

  test('starts over with one that is free again', () => {
    expect(nextEmoji([{ roleId: '1', emoji: '🟠' }])).toBe('🔴');
  });
});

describe('roleMenuProblem', () => {
  const limits = { roles: 20, name: 50, text: 40, role: 10 };
  const settings = (length: number, roles: number) =>
    ({
      message: { parts: [{ id: 'a', type: 'text', text: 'a'.repeat(length), accessory: null }] },
      roles: Array.from({ length: roles }, (_, index) => ({ roleId: String(index), emoji: 'ab' })),
    }) as unknown as Parameters<typeof roleMenuProblem>[0];

  test('leaves room for the list of roles', () => {
    expect(roleMenuProblem(settings(40, 0), { ownMessage: true, limits })).toBeNull();
    expect(roleMenuProblem(settings(28, 1), { ownMessage: true, limits })).toBeNull();
    expect(roleMenuProblem(settings(29, 1), { ownMessage: true, limits })).toEqual({ part: 'tooLong', maxText: 28 });
  });

  test("has none on a message that isn't the bot's", () => {
    expect(roleMenuProblem(settings(100, 1), { ownMessage: false, limits })).toBeNull();
  });
});

test('withoutCustomEmoji leaves only what a field can show', () => {
  expect(withoutCustomEmoji('<:drama:12345> Pick your roles')).toBe('Pick your roles');
});
