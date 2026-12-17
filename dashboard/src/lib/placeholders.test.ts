/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { fillPlaceholders, isLinkTemplate, mentionPlaceholders, type MessageData, PLAIN, unknownPlaceholders } from './placeholders';

/** What the bot fills them with: a mention in a message, and a name as plain text, and an owner who can only be a mention. */
const placeholders: MessageData['placeholders'] = {
  user: { '': '<@1>', [PLAIN]: 'Red Ash' },
  'server.vanity': { '': 'https://discord.gg/kanto', [PLAIN]: 'https://discord.gg/kanto' },
  'server.owner': { '': '<@2>' },
};
const data = { placeholders } as MessageData;

describe('fillPlaceholders', () => {
  test('mentions in a message, and names as plain text, like in a label', () => {
    expect(fillPlaceholders('Hi {user}', data)).toBe('Hi <@1>');
    expect(fillPlaceholders('Hi {user}', data, 'plain')).toBe('Hi Red Ash');
  });

  test('makes what goes in a link safe for it, but keeps a link as it is', () => {
    expect(fillPlaceholders('https://example.com/?name={user}', data, 'link')).toBe('https://example.com/?name=Red%20Ash');
    expect(fillPlaceholders('{server.vanity}', data, 'link')).toBe('https://discord.gg/kanto');
  });
});

describe('warnings', () => {
  test('tells placeholders that only buttons can not show from ones that are not there', () => {
    expect(unknownPlaceholders(['{nope}'], data, ['{server.owner} {other}'])).toEqual(['{nope}', '{other}']);
    expect(mentionPlaceholders(['{server.owner} {user} {other}'], data)).toEqual(['{server.owner}']);
  });
});

test.each([
  ['https://example.com/{user.id}', true],
  ['{server.vanity}', true],
  ['example.com/{user.id}', false],
  ['{user} and more', false],
])('%p can be a link once filled in: %p', (url, expected) => {
  expect(isLinkTemplate(url)).toBe(expected);
});
