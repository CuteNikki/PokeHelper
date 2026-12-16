import { beforeAll, describe, expect, test } from 'bun:test';
import { ComponentType, type APIButtonComponentWithCustomId, type APIContainerComponent } from 'discord.js';

import type { RoleMenu } from 'database/roleMenu';

import { getTranslate, initI18Next } from 'utility/i18next';
import { parseEmoji } from 'utility/emoji';
import { withText, withTitle } from 'utility/messages/slots';
import { defaultRoleMenuContent } from 'utility/roleMenuContent';
import { buildRoleMenuMessage, emojiKey, menuPermissions, REACTION_MENU_PERMISSIONS, reactionKey, ROLE_BUTTON_PREFIX } from 'utility/roleMenu';
import { parseMessageLink } from 'utility/discord';

beforeAll(() => initI18Next());

describe('parseEmoji', () => {
  const emojis = [
    { id: '111111111111111111', name: 'valor', animated: false },
    { id: '222222222222222222', name: 'Mystic', animated: true },
  ];

  test('takes normal emoji as they are, also with skin tones, joined emoji, flags and keycaps', () => {
    for (const emoji of ['🔴', '❤️', '👍🏽', '👩‍🚀', '🏳️‍🌈', '🇩🇪', '1️⃣']) expect(parseEmoji(emoji, emojis)).toBe(emoji);
  });

  test("finds the server's emoji by name, with or without colons, and ignores the case if needed", () => {
    expect(parseEmoji(':valor:', emojis)).toBe('<:valor:111111111111111111>');
    expect(parseEmoji('valor', emojis)).toBe('<:valor:111111111111111111>');
    expect(parseEmoji(':mystic:', emojis)).toBe('<a:Mystic:222222222222222222>');
  });

  test("takes the server's emoji typed in full, but not ones of other servers", () => {
    expect(parseEmoji('<:valor:111111111111111111>', emojis)).toBe('<:valor:111111111111111111>');
    expect(parseEmoji('<:other:333333333333333333>', emojis)).toBeNull();
  });

  test('refuses text, several emoji and unknown names', () => {
    for (const input of ['', 'hello', '🔴🔵', ':instinct:', 'a🔴']) expect(parseEmoji(input, emojis)).toBeNull();
  });
});

describe('buildRoleMenuMessage', () => {
  const menu = (changes: Partial<RoleMenu> = {}) =>
    ({
      id: 'menu',
      guildId: 'guild',
      channelId: 'channel',
      messageId: null,
      message: null,
      style: 'buttons',
      ownMessage: true,
      enabled: true,
      singleChoice: false,
      requiredRoleIds: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: Array.from({ length: 7 }, (_, i) => ({
        id: String(i),
        menuId: 'menu',
        roleId: `role${i}`,
        emoji: '🔴',
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      ...changes,
    }) as RoleMenu;

  /** A menu's message with a title and description of its own, as it's stored. */
  const written = (title: string, description: string) =>
    withText(withTitle(defaultRoleMenuContent('buttons'), title), 'description', description) as unknown as RoleMenu['message'];

  const render = (roleMenu: RoleMenu) =>
    (buildRoleMenuMessage(roleMenu, getTranslate('en')).components ?? []).map((component) =>
      'toJSON' in component ? component.toJSON() : component,
    ) as APIContainerComponent[];

  const buttons = (container: APIContainerComponent) =>
    container.components.flatMap((component) => (component.type === ComponentType.ActionRow ? component.components : [])) as APIButtonComponentWithCustomId[];

  test('lists the roles with their emoji, and has a button for each, at most 5 in a row', () => {
    const [container] = render(menu());
    const text = JSON.stringify(container);
    expect(text).toContain('Pick your roles');
    expect(text).toContain('🔴 <@&role0>');
    expect(container!.components.filter((component) => component.type === ComponentType.ActionRow)).toHaveLength(2);
    expect(buttons(container!).map((button) => button.custom_id)).toEqual(Array.from({ length: 7 }, (_, i) => `${ROLE_BUTTON_PREFIX}role${i}`));
  });

  test('uses the custom title and description', () => {
    const text = JSON.stringify(render(menu({ message: written('Teams', 'Pick **one**') })));
    expect(text).toContain('### Teams');
    expect(text).toContain('Pick **one**');
    expect(text).not.toContain('Pick your roles');
  });

  test('has its list and buttons where they were put, and buttons of its own that find the menu', () => {
    const button = { id: 'rules', label: 'Rules', emoji: null, color: 'primary', action: { type: 'message', messageId: 'm' } };
    const parts = [
      { id: 'roleButtons', type: 'slot', slot: 'roleButtons' },
      { id: 'row', type: 'buttons', buttons: [button] },
      { id: 'roleList', type: 'slot', slot: 'roleList' },
    ];
    const components = render(menu({ message: { parts } })) as unknown as { type: ComponentType; components?: { custom_id: string }[]; content?: string }[];
    expect(components.map(({ type }) => type)).toEqual([ComponentType.ActionRow, ComponentType.ActionRow, ComponentType.ActionRow, ComponentType.TextDisplay]);
    expect(components[2]!.components![0]!.custom_id).toBe('cmsg:rolemenu-menu:rules');
    expect(components[3]!.content).toContain('🔴 <@&role0>');
  });

  test('a long description, like rules, fits with all roles, and gives way only when long emoji need the room', () => {
    const textOf = (changes: Partial<RoleMenu>) => {
      const [container] = render(menu(changes));
      return container!.components.flatMap((component) => (component.type === ComponentType.TextDisplay ? [component.content] : [])).join('');
    };
    const rules = 'Be kind. '.repeat(333);
    expect(textOf({ message: written('Rules', rules) })).toContain(rules);

    // The longest emoji there can be, on every role of a full menu, while the menu is off and says so
    const emoji = `<a:${'x'.repeat(32)}:12345678901234567890>`;
    const roles = Array.from({ length: 20 }, (_, i) => ({
      id: String(i),
      menuId: 'menu',
      roleId: `1234567890123456789${i}`,
      emoji,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    const text = textOf({ message: written('T'.repeat(100), rules), roles, enabled: false });
    expect(text.length).toBeLessThanOrEqual(4000);
    expect(text).toContain('…');
    expect(text).toContain(emoji);
  });

  test("a menu with reactions lists the roles, has no buttons, and says under the list when it's off", () => {
    const [container] = render(menu({ style: 'reactions', enabled: false }));
    expect(buttons(container!)).toEqual([]);
    const texts = container!.components.flatMap((component) => (component.type === ComponentType.TextDisplay ? [component.content] : []));
    expect(texts).toHaveLength(4);
    expect(texts[1]).toContain('React');
    expect(texts[3]).toContain('turned off');
  });

  test("a menu that's off says so and disables its buttons", () => {
    const [container] = render(menu({ enabled: false }));
    expect(JSON.stringify(container)).toContain('turned off');
    expect(buttons(container!).every((button) => button.disabled)).toBe(true);
  });
});

describe('menuPermissions', () => {
  test('has what the bot needs for its own message and for reactions', () => {
    expect(menuPermissions({ style: 'buttons', ownMessage: true })).toEqual(['ViewChannel', 'SendMessages']);
    expect(menuPermissions({ style: 'reactions', ownMessage: false })).toEqual(REACTION_MENU_PERMISSIONS);
    expect(menuPermissions({ style: 'reactions', ownMessage: true }).toSorted()).toEqual([...REACTION_MENU_PERMISSIONS, 'SendMessages'].toSorted() as never);
  });
});

describe('parseMessageLink', () => {
  const ids = { guildId: '111111111111111111', channelId: '222222222222222222', messageId: '333333333333333333' };

  test('reads links from Copy Message Link, also of the test versions of Discord and its old domain', () => {
    for (const host of ['discord.com', 'ptb.discord.com', 'canary.discord.com', 'discordapp.com']) {
      expect(parseMessageLink(`https://${host}/channels/${ids.guildId}/${ids.channelId}/${ids.messageId}`)).toEqual(ids);
    }
    expect(parseMessageLink(`  https://discord.com/channels/${ids.guildId}/${ids.channelId}/${ids.messageId}/ `)).toEqual(ids);
  });

  test('refuses channel links, other sites and text', () => {
    for (const input of [
      `https://discord.com/channels/${ids.guildId}/${ids.channelId}`,
      `https://example.com/channels/${ids.guildId}/${ids.channelId}/${ids.messageId}`,
      `https://discord.com.example.com/channels/${ids.guildId}/${ids.channelId}/${ids.messageId}`,
      'rules',
      '',
    ]) {
      expect(parseMessageLink(input)).toBeNull();
    }
  });
});

describe('emoji of reactions', () => {
  test("a server emoji matches its reaction by ID, whatever it's called now", () => {
    expect(emojiKey('<:valor:111111111111111111>')).toBe(reactionKey({ id: '111111111111111111', name: 'renamed' }));
    expect(emojiKey('<a:dance:222222222222222222>')).toBe(reactionKey({ id: '222222222222222222', name: 'dance' }));
  });

  test('a normal emoji matches its reaction with or without the variation selector', () => {
    expect(emojiKey('❤️')).toBe(reactionKey({ id: null, name: '❤' }));
    expect(emojiKey('❤')).toBe(reactionKey({ id: null, name: '❤️' }));
    expect(emojiKey('🔴')).toBe(reactionKey({ id: null, name: '🔴' }));
    expect(emojiKey('🔴')).not.toBe(reactionKey({ id: null, name: '🔵' }));
  });
});
