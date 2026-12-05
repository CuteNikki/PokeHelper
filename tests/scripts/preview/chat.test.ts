import { expect, test } from 'bun:test';

import { Chat } from '../../../src/scripts/preview/discord';

test('pointing at a message shows it hovered in that step only, as your own or another member message', () => {
  const chat = new Chat();
  chat.set('1', { body: { content: 'hello there' }, ephemeral: false, authorId: 'a', attachments: {} });
  chat.beginStep();
  chat.hover('hello', 'a');
  expect(chat.shown()[0]?.hovered).toBe('own');
  chat.beginStep();
  chat.hover('hello', 'b');
  expect(chat.shown()[0]?.hovered).toBe('other');
  chat.beginStep();
  chat.set('1', { ...chat.messages.get('1')!, edited: true });
  expect(chat.shown()[0]?.hovered).toBeUndefined();
});

test('opening a select shows its message hovered with that select open', () => {
  const chat = new Chat();
  chat.set('1', { body: { content: 'pick one' }, ephemeral: false, authorId: 'bot', attachments: {} });
  chat.beginStep();
  chat.openSelect('1', 'pick', 'a');
  expect(chat.shown()[0]?.openSelect).toBe('pick');
  expect(chat.shown()[0]?.hovered).toBe('other');
});
