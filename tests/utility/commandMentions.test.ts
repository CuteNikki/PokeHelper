import { describe, expect, test } from 'bun:test';
import { Collection, type ApplicationCommand } from 'discord.js';

import { commandTexts, setCommandIds } from 'utility/commandMentions';

describe('commandTexts', () => {
  test('is the command as code until its ID is known', () => {
    setCommandIds(new Collection());
    expect(commandTexts['giveaway start']).toBe('`/giveaway start`');
  });

  test('mentions a command whose ID is known, with its subcommand', () => {
    setCommandIds(new Collection([['1', { name: 'giveaway', id: '123' } as ApplicationCommand]]));
    expect(commandTexts['giveaway start']).toBe('</giveaway start:123>');
    expect(commandTexts.giveaway).toBe('</giveaway:123>');
    expect(commandTexts['welcome-config settings']).toBe('`/welcome-config settings`');
  });
});
