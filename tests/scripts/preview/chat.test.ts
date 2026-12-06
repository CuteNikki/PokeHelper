import { expect, test } from 'bun:test';

import { ApplicationCommandType, ContextMenuCommandBuilder, SlashCommandBuilder } from 'discord.js';

import type { ExtendedClient } from 'classes/base/client';

import { Chat, autocomplete, commandList, createClient } from '../../../src/scripts/preview/discord';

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

test('the command picker lists subcommands on their own lines, in order, leaves out menu commands and filters by what was typed', () => {
  const giveaway = new SlashCommandBuilder()
    .setName('giveaway')
    .setDescription('Giveaways')
    .addSubcommand((sub) => sub.setName('start').setDescription('Start one'))
    .addSubcommand((sub) => sub.setName('list').setDescription('See them'));
  const help = new SlashCommandBuilder().setName('help').setDescription('All the commands');
  const menu = new ContextMenuCommandBuilder().setName('Report').setType(ApplicationCommandType.Message);
  const commands = new Map([giveaway, help, menu].map((data) => [data.name, { options: { data } }]));
  const client = { commands } as unknown as ExtendedClient;
  expect(commandList(client, '').map((row) => row.name)).toEqual(['giveaway list', 'giveaway start', 'help']);
  expect(commandList(client, 'gi')).toEqual([
    { name: 'giveaway list', description: 'See them' },
    { name: 'giveaway start', description: 'Start one' },
  ]);
});

test("typing in an option with suggestions sends the handler what's typed there, keeps what it answers and counts the other options", async () => {
  const data = new SlashCommandBuilder()
    .setName('team')
    .setDescription('Teams')
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Add one')
        .addStringOption((option) => option.setName('pokemon').setDescription('Which one').setAutocomplete(true).setRequired(true))
        .addIntegerOption((option) => option.setName('level').setDescription('Its level'))
        .addBooleanOption((option) => option.setName('shiny').setDescription('Shiny or not')),
    );
  const { client } = createClient();
  client.commands.set('team', { options: { data } } as never);
  const suggestions = autocomplete(client, '/team add', 'pokemon', 'char');
  expect(suggestions.interaction.options.getSubcommand()).toBe('add');
  expect(suggestions.interaction.options.getFocused()).toBe('char');
  await suggestions.interaction.respond([{ name: 'Charmander', value: 'charmander' }]);
  expect(suggestions).toMatchObject({ description: 'Which one', more: 2, choices: ['Charmander'] });
  expect(() => autocomplete(client, '/team add', 'level', '')).toThrow('has no option level with suggestions');
});
