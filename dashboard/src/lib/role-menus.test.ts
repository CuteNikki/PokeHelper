/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { nextEmoji, roleMenuText, withoutCustomEmoji } from './role-menus';

const defaults = { title: '<:drama:12345> Pick your roles', description: 'Click a button.', disabled: 'Turned off.', color: 0 };
const settings = {
  name: null,
  title: null,
  description: null,
  channelId: '1',
  enabled: true,
  singleChoice: false,
  removeOnUnreact: true,
  requiredRoleIds: [],
  roles: [{ roleId: '5', emoji: '🔴' }],
};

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

test('roleMenuText says the defaults where nothing is written, and that a menu is off', () => {
  expect(roleMenuText({ ...settings, title: '  ' }, defaults, true)).toBe('### <:drama:12345> Pick your roles\nClick a button.\n\n🔴 <@&5>');
  expect(roleMenuText({ ...settings, title: 'Colors', description: 'Pick one' }, defaults, false)).toBe('### Colors\nPick one\n\n🔴 <@&5>\n\n-# Turned off.');
});

test('withoutCustomEmoji leaves only what a field can show', () => {
  expect(withoutCustomEmoji(defaults.title)).toBe('Pick your roles');
});
