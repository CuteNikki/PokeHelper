import { expect, test } from 'bun:test';

import type { Names } from '../../../src/scripts/preview/markdown';
import { renderPage, type PreviewMessage } from '../../../src/scripts/preview/page';

const names: Names = {
  users: { '1': { name: 'Poke Helper', bot: true }, '2': { name: 'Snowphie' } },
  channels: {},
  roles: {},
  commands: {},
  emojis: {},
  locale: 'en-GB',
  timeZone: 'Europe/Berlin',
};
const text = (authorId: string, content: string, extra: Partial<PreviewMessage> = {}): PreviewMessage => ({
  body: { content },
  ephemeral: false,
  authorId,
  attachments: {},
  ...extra,
});
const render = (messages: PreviewMessage[]) => renderPage([{ frame: { scene: 's', label: 's', messages, names } }], 'dark');
const count = (html: string, part: string) => html.split(part).length - 1;

test('messages in a row by the same author are grouped under the first, like on Discord', () => {
  const html = render([text('1', 'one'), text('1', 'two'), text('2', 'three'), text('1', 'four')]);
  expect(count(html, '<div class="message grouped">')).toBe(1);
  expect(count(html, 'class="username"')).toBe(3);
});

test('a reply to a command and an ephemeral message start a group of their own', () => {
  const html = render([
    text('1', 'one'),
    text('1', 'two', { usedBy: { userId: '2', command: 'help' } }),
    text('1', 'three', { ephemeral: true, usedBy: { userId: '2', command: 'help' } }),
    text('1', 'four'),
  ]);
  expect(count(html, '<div class="message grouped">')).toBe(0);
});
