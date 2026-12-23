import { beforeAll, describe, expect, test } from 'bun:test';

import { DiscordAPIError, type Guild, Locale, RESTJSONErrorCodes } from 'discord.js';

import type { ExtendedClient } from 'classes/base/client';

import type { Tag } from 'database/tags';

import { initI18Next } from 'utility/i18next';
import { isBotCommand, saveTag, tagCommandBody, TagError, usedCommand } from 'utility/tagCommands';
import { textContent } from 'utility/tags';

beforeAll(() => initI18Next());

describe("a tag's own command", () => {
  test('is called like the tag in every language, with the option of /tag', () => {
    const command = tagCommandBody('friend-codes');
    expect(command.name).toBe('friend-codes');
    expect(command.name_localizations).toBeUndefined();
    expect(command.description).toBe('Post the tag friend-codes');
    expect(command.description_localizations?.[Locale.German]).toBe('Poste den Tag friend-codes');
    expect(command.options?.map(({ name, name_localizations }) => [name, name_localizations?.[Locale.German]])).toEqual([['for', 'für']]);
  });

  test("can't have the name of one of the bot's, in any language", () => {
    const names = ['tag', 'Giveaway'];
    expect(isBotCommand(names, 'tag')).toBe(true);
    expect(isBotCommand(names, 'giveaway')).toBe(true);
    // What /role is called in German
    expect(isBotCommand(names, 'rolle')).toBe(true);
    expect(isBotCommand(names, 'rules')).toBe(false);
  });
});

describe('usedCommand', () => {
  const command = (name: string, devOnly = false) => [name, { options: { data: { name }, devOnly } }] as const;
  const commands = new Map([command('tag'), command('modmail'), command('reload', true)]) as unknown as ExtendedClient['commands'];
  /** The command used with a name, where the server's tags have the command `tag-command`. */
  const used = async (commandName: string, commandGuildId: string | null, commandId = 'tag-command') =>
    (await usedCommand(commands, { commandName, commandGuildId, commandId }, (_, id) => Promise.resolve(id === 'tag-command')))?.options.data.name;

  test("is the bot's own, or /tag for a server's", async () => {
    expect(await used('modmail', null)).toBe('modmail');
    expect(await used('rules', '1')).toBe('tag');
    expect(await used('gone', null)).toBeUndefined();
  });

  test("is /tag for a tag's command that a newer one of the bot shares its name with, and only for that", async () => {
    expect(await used('modmail', '1')).toBe('tag');
    expect(await used('modmail', '1', 'another')).toBe('modmail');
  });

  test("is the bot's when the tags can't be read", async () => {
    const failing = usedCommand(commands, { commandName: 'modmail', commandGuildId: '1', commandId: 'tag-command' }, () => Promise.reject(new Error('No')));
    expect((await failing)?.options.data.name).toBe('modmail');
  });

  test("is the developers' on their server", async () => {
    expect(await used('reload', '1')).toBe('reload');
  });
});

describe('saveTag', () => {
  const tag = { id: 'a', guildId: '1', name: 'rules', content: textContent('Be kind'), commandId: null } as unknown as Tag;
  const guildWith = (post: () => Promise<unknown>) =>
    ({ id: '1', name: 'Test', client: { application: { id: '2' }, commands: new Map([['tag', {}]]), rest: { post } } }) as unknown as Guild;
  const problemOf = (run: Promise<unknown>) => run.then(() => null).catch((error: unknown) => (error instanceof TagError ? error.problem : error));

  test("saves nothing when the bot has a command with that name, or Discord doesn't take it", async () => {
    let asked = 0;
    const refuse = () => {
      asked++;
      const code = RESTJSONErrorCodes.MissingAccess;
      return Promise.reject(new DiscordAPIError({ code, message: 'Missing Access' }, code, 403, 'POST', '', {}));
    };
    expect(await problemOf(saveTag(guildWith(refuse), { ...tag, name: 'tag' }, { hasCommand: true }))).toBe('commandTaken');
    expect(asked).toBe(0);
    expect(await problemOf(saveTag(guildWith(refuse), tag, { hasCommand: true }))).toBe('commandFailed');
    expect(asked).toBe(1);
  });
});
