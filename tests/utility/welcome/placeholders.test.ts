import { beforeAll, describe, expect, test } from 'bun:test';

import { getTranslate, initI18Next } from 'utility/i18next';
import {
  filledStyles,
  fillPlaceholders,
  formatLongDuration,
  isImageInput,
  isLinkTemplate,
  PLACEHOLDER_NAMES,
  PLAIN,
  type PlaceholderValues,
} from 'utility/welcome/placeholders';

beforeAll(() => initI18Next());

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 2, 12);

const values = (overrides: { user?: Partial<PlaceholderValues['user']>; server?: Partial<PlaceholderValues['server']> } = {}): PlaceholderValues => ({
  user: {
    id: '111',
    name: 'Ni_kki',
    username: 'nikki',
    avatar: 'https://cdn.discordapp.com/avatars/111/a.png',
    createdAt: NOW - 400 * DAY,
    joinedAt: NOW - 95 * DAY,
    roleIds: ['5', '6'],
    level: 12,
    ...overrides.user,
  },
  server: {
    id: '999',
    name: 'Poké *Club*',
    description: null,
    icon: 'https://cdn.discordapp.com/icons/999/i.png',
    banner: null,
    ownerId: '222',
    createdAt: NOW - 3 * 365 * DAY,
    rulesChannelId: '333',
    vanityCode: 'pokeclub',
    boosts: 14,
    boostLevel: 2,
    channels: 40,
    roles: 20,
    emojis: 50,
    memberCount: 1234,
    ...overrides.server,
  },
  now: NOW,
});

const en = () => getTranslate('en');
const fill = (text: string, v = values()) => fillPlaceholders(text, v, en());

describe('fillPlaceholders', () => {
  test('fills in the member and the server, escaping markdown in names', () => {
    expect(fill('Hi {user} ({user.name}), welcome to {server}!').text).toBe('Hi <@111> (Ni\\_kki), welcome to Poké \\*Club\\*!');
  });

  test("doesn't mind the case of names", () => {
    expect(fill('{USER.ID} {Server.Id}').text).toBe('111 999');
  });

  test('writes counts with separators, and as ordinals in the language', () => {
    expect(fill('{memberCount} {memberCount:ordinal}').text).toBe('1,234 1,234th');
    expect(fill('{server.boosts:ordinal} {server.boostLevel:ordinal}').text).toBe('14th 2nd');
    expect(fillPlaceholders('{memberCount:ordinal}', values(), getTranslate('de')).text).toBe('1.234.');
  });

  test('writes dates as Discord timestamps, relative by default', () => {
    const seconds = Math.floor((NOW - 400 * DAY) / 1000);
    expect(fill('{user.createdAt}').text).toBe(`<t:${seconds}:R>`);
    expect(fill('{user.createdAt:date} {user.createdAt:fullLong}').text).toBe(`<t:${seconds}:d> <t:${seconds}:F>`);
  });

  test('writes a duration in words, with its largest unit', () => {
    expect(fill('{user.joinedAt:duration}').text).toBe('3 months');
    expect(fill('{server.createdAt:duration}').text).toBe('3 years');
  });

  test('says unknown for a join date the bot never knew', () => {
    expect(fill('{user.joinedAt:duration}', values({ user: { joinedAt: null } })).text).toBe('unknown');
  });

  test('mentions roles without pinging, or says there were none', () => {
    expect(fill('{user.roles}').text).toBe('<@&5>, <@&6>');
    expect(fill('{user.roles}', values({ user: { roleIds: [] } })).text).toBe('no roles');
  });

  test('leaves out what the server does not have', () => {
    expect(fill('[{server.banner}][{server.description}]').text).toBe('[][]');
    expect(fill('{server.rules} {server.vanity}').text).toBe('<#333> https://discord.gg/pokeclub');
  });

  test('keeps unknown placeholders and wrong styles as typed, and reports each once', () => {
    const result = fill('{user.nope} {user.name:date} {memberCount:date} {user.nope}');
    expect(result.text).toBe('{user.nope} {user.name:date} {memberCount:date} {user.nope}');
    expect(result.unknown).toEqual(['{user.nope}', '{user.name:date}', '{memberCount:date}']);
  });

  test('writes \\{ as a brace that is not a placeholder', () => {
    expect(fill('\\{user} is {user}').text).toBe('{user} is <@111>');
  });

  test('leaves other braces alone', () => {
    expect(fill('{ hi } {}').text).toBe('{ hi } {}');
  });

  test('every placeholder fills in without being reported', () => {
    const result = fill(PLACEHOLDER_NAMES.map((name) => `{${name}}`).join(' '));
    expect(result.unknown).toEqual([]);
  });
});

test.each([
  [30_000, 'less than a minute'],
  [60_000, '1 minute'],
  [DAY, '1 day'],
  [15 * DAY, '2 weeks'],
  [400 * DAY, '1 year'],
])('%pms is %p', (ms, expected) => {
  expect(formatLongDuration(ms, en())).toBe(expected);
});

test.each([
  ['https://example.com/banner.png', true],
  ['{server.banner}', true],
  ['{Server.Icon}', true],
  [' {user.avatar} ', true],
  ['http://example.com/a.png', false],
  ['{server.name}', false],
  ['https://example.com/a b.png', false],
  ['not a link', false],
])('%p is an image: %p', (input, expected) => {
  expect(isImageInput(input)).toBe(expected);
});

test('fills a placeholder in every style it takes, and as plain text where it can be', () => {
  expect(Object.keys(filledStyles('user.name', values(), en()))).toEqual(['', PLAIN]);
  expect(Object.keys(filledStyles('memberCount', values(), en()))).toEqual(['', 'ordinal', PLAIN, `${PLAIN}ordinal`]);
  expect(Object.keys(filledStyles('server.owner', values(), en()))).toEqual(['']);
  const styles = filledStyles('user.joinedAt', values(), en());
  expect(Object.keys(styles)).toEqual([
    '',
    'relative',
    'date',
    'datelong',
    'time',
    'full',
    'fulllong',
    'duration',
    PLAIN,
    `${PLAIN}relative`,
    `${PLAIN}date`,
    `${PLAIN}datelong`,
    `${PLAIN}duration`,
  ]);
  for (const [style, filled] of Object.entries(styles)) {
    const plain = style.startsWith(PLAIN);
    const name = plain ? style.slice(PLAIN.length) : style;
    expect(fillPlaceholders(`{user.joinedAt${name && `:${name}`}}`, values(), en(), plain ? 'plain' : 'text').text).toBe(filled);
  }
});

describe('plain text, like a button label', () => {
  const plain = (text: string) => fillPlaceholders(text, values(), en(), 'plain');

  test('names the user instead of mentioning them, without markdown', () => {
    expect(plain('Hi {user}, welcome to {server}!').text).toBe('Hi Ni_kki, welcome to Poké *Club*!');
  });

  test('writes dates in words, without a time, which would be the same for every reader', () => {
    expect(plain('{user.joinedAt}').text).toBe('3 months ago');
    expect(plain('{user.joinedAt:duration}').text).toBe('3 months');
    expect(plain('{user.joinedAt:dateLong}').text).toBe('August 29, 2026');
    expect(plain('{user.joinedAt:time}')).toEqual({ text: '{user.joinedAt:time}', unknown: ['{user.joinedAt:time}'] });
  });

  test('leaves what can only be a mention as it was typed, to warn about', () => {
    expect(plain('{server.owner} {user.roles} {server.rules}').unknown).toEqual(['{server.owner}', '{user.roles}', '{server.rules}']);
  });
});

describe('links', () => {
  const link = (text: string) => fillPlaceholders(text, values(), en(), 'link').text;

  test('makes what goes in a link safe for it, but keeps a link as it is', () => {
    expect(link('https://example.com/?name={user.name}&server={server}')).toBe('https://example.com/?name=Ni_kki&server=Pok%C3%A9%20*Club*');
    expect(link('{server.vanity}')).toBe('https://discord.gg/pokeclub');
  });

  test.each([
    ['https://example.com', true],
    ['https://example.com/{user.id}', true],
    ['{server.vanity}', true],
    ['{server.vanity}/more', true],
    ['example.com/{user.id}', false],
    ['https://{user.name} space', false],
  ])('%p can be a link once filled in: %p', (url, expected) => {
    expect(isLinkTemplate(url)).toBe(expected);
  });
});
