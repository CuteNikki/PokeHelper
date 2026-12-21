import { EventEmitter } from 'node:events';

import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { type APIActionRowComponent, type APIButtonComponentWithCustomId, type Client, Events, GatewayDispatchEvents, type GuildEmoji } from 'discord.js';

import type { RoleMenu } from 'database/roleMenu';

import { isLockedEmoji, trackEmojiLocks, usableEmoji } from 'utility/emoji';
import { buildCustomMessage } from 'utility/messages/build';
import type { MessageButton } from 'utility/messages/content';
import { withShownEmojis } from 'utility/roleMenu';

const LOCKED = '<:locked:111111111111111111>';
const OPEN = '<:open:222222222222222222>';

/** The bot's cache, with one emoji locked since its server lost boosts, and one that isn't. */
const clientWith = (locked: boolean) =>
  ({
    emojis: {
      cache: new Map([
        ['111111111111111111', { available: !locked }],
        ['222222222222222222', { available: true }],
      ]),
    },
    on: () => null,
  }) as unknown as Client;

beforeAll(() => trackEmojiLocks(clientWith(true)));
afterAll(() => trackEmojiLocks(clientWith(false)));

test('tells locked emojis from usable ones', () => {
  expect(isLockedEmoji(LOCKED)).toBe(true);
  expect([OPEN, '⭐', 'not an emoji'].map(isLockedEmoji)).toEqual([false, false, false]);
  expect(usableEmoji(LOCKED)).toBeNull();
  expect(usableEmoji(OPEN)).toBe(OPEN);
});

describe('buttons', () => {
  const button = (id: string, label: string | null, emoji: string): MessageButton => ({
    id,
    label,
    emoji,
    color: 'primary',
    action: { type: 'link', url: 'https://example.com' },
  });
  const built = (buttons: MessageButton[]) =>
    (buildCustomMessage('msg', { parts: [{ id: 'row', type: 'buttons', buttons }] }, new Map()).components ?? []).map((component) =>
      'toJSON' in component ? component.toJSON() : component,
    )[0] as APIActionRowComponent<APIButtonComponentWithCustomId>;

  test('leave a locked emoji out, and have its name when they had nothing else', () => {
    const [labeled, bare, open] = built([button('a', 'Rules', LOCKED), button('b', null, LOCKED), button('c', null, OPEN)]).components;
    expect([labeled!.label, labeled!.emoji]).toEqual(['Rules', undefined]);
    expect([bare!.label, bare!.emoji]).toEqual(['locked', undefined]);
    expect(open!.emoji?.id).toBe('222222222222222222');
  });
});

describe('role menus', () => {
  const menu = (emojis: string[]) =>
    ({ roles: emojis.map((emoji, index) => ({ id: String(index), menuId: 'menu', roleId: `role${index}`, emoji })) }) as unknown as RoleMenu;

  test('show a locked emoji as another one of their own, the same for roles that share it, and keep the rest', () => {
    const shown = withShownEmojis(menu([LOCKED, '1️⃣', LOCKED, OPEN])).roles.map((role) => role.emoji);
    expect(shown).toEqual(['2️⃣', '1️⃣', '2️⃣', OPEN]);
  });

  test('are left as they are without a locked emoji', () => {
    const unchanged = menu(['🔴', OPEN]);
    expect(withShownEmojis(unchanged)).toBe(unchanged);
  });
});

/** A client with one server and its emoji, which gets packets like from Discord. */
function fakeClient() {
  const emoji = { id: '111111111111111111', available: true } as GuildEmoji;
  const emojis = new Map([[emoji.id, emoji]]);
  const client = Object.assign(new EventEmitter(), {
    guilds: { cache: new Map([['1', { emojis: { cache: emojis } }]]) },
    emojis: { cache: emojis },
  });
  trackEmojiLocks(client as unknown as Client);
  const send = (available: boolean) =>
    client.emit(Events.Raw, { t: GatewayDispatchEvents.GuildEmojisUpdate, d: { guild_id: '1', emojis: [{ id: emoji.id, name: 'valor', available }] } });
  return { client, emoji, send };
}

test('an emoji being locked or unlocked is noted and told, which discord.js does neither of', () => {
  const { client, emoji, send } = fakeClient();
  const changes: [boolean | null, boolean | null][] = [];
  client.on(Events.GuildEmojiUpdate, (before: GuildEmoji, after: GuildEmoji) => changes.push([before.available, after.available]));

  send(false);
  expect(isLockedEmoji(`<:valor:${emoji.id}>`)).toBe(true);
  send(false);
  send(true);
  expect(isLockedEmoji(`<:valor:${emoji.id}>`)).toBe(false);
  // Only changes, once each
  expect(changes).toEqual([
    [true, false],
    [false, true],
  ]);
  trackEmojiLocks(clientWith(true));
});
