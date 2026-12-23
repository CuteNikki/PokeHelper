import { expect, test } from 'bun:test';
import { DiscordAPIError, RESTJSONErrorCodes } from 'discord.js';

import { limitOf } from 'utility/modmail/limits';

const refused = (code: number) => new DiscordAPIError({ code, message: 'No' }, code, 400, 'POST', '', {});

test('tells which limit of Discord is reached', () => {
  expect(limitOf(refused(RESTJSONErrorCodes.MaximumActiveThreads))).toBe('threads');
  expect(limitOf(refused(RESTJSONErrorCodes.MaximumNumberOfWebhooksReached))).toBe('webhooks');
  expect(limitOf(refused(RESTJSONErrorCodes.MaximumNumberOfWebhooksPerGuildReached))).toBe('webhooks');
  expect(limitOf(refused(RESTJSONErrorCodes.MissingPermissions))).toBeNull();
  expect(limitOf(new Error('No'))).toBeNull();
});
