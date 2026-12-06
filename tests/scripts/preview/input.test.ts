import { expect, test } from 'bun:test';

import { chatInput } from '../../../src/scripts/preview/input';

const app = { name: 'Poke Helper', avatar: 'data:,' };

test('the empty chat input says which channel a message would go to, with no command picker', () => {
  const html = chatInput({ text: '', channel: 'general', app });
  expect(html).toContain('<div class="chat-input-text placeholder">Message #general</div>');
  expect(html).not.toContain('command-picker');
});

test('after a slash the command picker lists the commands with what they do and the app they are from', () => {
  const html = chatInput({ text: '/', channel: 'general', app, commands: [{ name: 'giveaway list', description: 'See the giveaways' }] });
  expect(html).toContain('<div class="chat-input-text">/</div>');
  expect(html).toContain('<div class="command-name">/giveaway list</div><div class="command-description">See the giveaways</div>');
  expect(html).toContain('<div class="command-app">Poke Helper</div>');
});
