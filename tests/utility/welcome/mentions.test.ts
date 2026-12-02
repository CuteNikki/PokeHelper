import { expect, test } from 'bun:test';

import { type MentionTargets, mentionsToNames, namesToMentions } from 'utility/welcome/mentions';

const targets: MentionTargets = {
  channels: [
    { id: '1', name: 'rules' },
    { id: '2', name: 'general' },
    { id: '3', name: 'general-chat' },
    { id: '4', name: 'twin' },
    { id: '5', name: 'twin' },
  ],
  roles: [
    { id: '10', name: 'Trainer' },
    { id: '11', name: 'Pokémon Trainer' },
    { id: '12', name: 'Mods' },
  ],
  emojis: [
    { id: '20', name: 'pokeball', animated: false },
    { id: '21', name: 'pika_dance', animated: true },
  ],
};

test('turns channels, roles and emojis typed by name into mentions', () => {
  expect(namesToMentions('Read #rules, @Mods are here :pokeball: :pika_dance:', targets)).toBe('Read <#1>, <@&12> are here <:pokeball:20> <a:pika_dance:21>');
});

test('takes the longest name that fits, also with spaces', () => {
  expect(namesToMentions('#general-chat and #general.', targets)).toBe('<#3> and <#2>.');
  expect(namesToMentions('@Pokémon Trainer and @Trainer', targets)).toBe('<@&11> and <@&10>');
});

test("doesn't mind the case, but needs the name to end there", () => {
  expect(namesToMentions('#RULES @mods', targets)).toBe('<#1> <@&12>');
  expect(namesToMentions('#rulesbook @Modsquad', targets)).toBe('#rulesbook @Modsquad');
});

test('leaves emails, code, placeholders and what is already a mention alone', () => {
  const text = 'mail@Mods.com `#rules` {user.createdAt:date}:pokeball: <#2> <:pokeball:20> ```\n#rules\n```';
  expect(namesToMentions(text, targets)).toBe('mail@Mods.com `#rules` {user.createdAt:date}<:pokeball:20> <#2> <:pokeball:20> ```\n#rules\n```');
});

test('leaves unknown names and @everyone as typed', () => {
  expect(namesToMentions('#nope @everyone @here :nope:', targets)).toBe('#nope @everyone @here :nope:');
});

test('turns mentions back into names to edit them', () => {
  expect(mentionsToNames('Read <#1>, <@&11> <a:pika_dance:21>', targets)).toBe('Read #rules, @Pokémon Trainer :pika_dance:');
});

test('keeps the ID where the name would point somewhere else', () => {
  // Two channels share the name, and a name running into a longer one would become that one
  expect(mentionsToNames('<#5> and <#2>-chat', targets)).toBe('<#5> and <#2>-chat');
  // Deleted ones are unknown, so they stay as they are
  expect(mentionsToNames('<#99> <@&98>', targets)).toBe('<#99> <@&98>');
});

test('editing and saving again gives the same text', () => {
  const stored = 'Hi {user}! See <#1> and <#3>, ask <@&12> <:pokeball:20>';
  expect(namesToMentions(mentionsToNames(stored, targets), targets)).toBe(stored);
});
