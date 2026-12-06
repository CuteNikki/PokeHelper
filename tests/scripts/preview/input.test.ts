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

const option = { name: 'pokemon', description: 'The Pokémon, by name or Pokédex number', value: '', more: 1, choices: ['#0001 Bulbasaur', '#0002 Ivysaur'] };

test("while an option is filled in, a bar says what it's for and the app suggests values above the input", () => {
  const html = chatInput({ text: '/pokedex', channel: 'general', app, option });
  expect(html).toContain(
    '<span class="chat-input-bar-option">pokemon</span><span class="chat-input-bar-description">The Pokémon, by name or Pokédex number</span>',
  );
  expect(html).toContain(
    '<h3 class="option-list-title">Options</h3><div class="option-choice">#0001 Bulbasaur</div><div class="option-choice">#0002 Ivysaur</div>',
  );
  expect(html).not.toContain('command-picker');
});

test("the input shows the command, the option as a pill with what's typed in it and how many options are left, with the app where the plus was", () => {
  const html = chatInput({ text: '/pokedex', channel: 'general', app, option: { ...option, value: 'char' } });
  expect(html).toContain(
    '<span class="chat-input-command">/pokedex</span><span class="option-pill"><span class="option-pill-key">pokemon</span><span class="option-pill-value">char</span></span><span class="chat-input-more">+1 more</span>',
  );
  expect(html).toContain('<div class="chat-input-app"><img src="data:," alt=""></div>');
  expect(html).not.toContain('class="chat-input-button attach"');
});

test('without other options or suggestions, neither the count nor the list is there', () => {
  const html = chatInput({ text: '/pokedex', channel: 'general', app, option: { ...option, more: 0, choices: [] } });
  expect(html).not.toContain('chat-input-more');
  expect(html).not.toContain('option-list');
});
