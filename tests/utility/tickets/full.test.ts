import { describe, expect, test } from 'bun:test';
import { ChannelType, Collection, DiscordAPIError, type Guild, RESTJSONErrorCodes } from 'discord.js';

import type { TicketTypeWithPanel } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import { fullPlace } from 'utility/tickets/access';
import { fullPlaceOf } from 'utility/tickets/channel';

/** A server with some channels, as many of them in its category for tickets as given, and threads, which don't count. */
function server(channels: number, inCategory: number, threads = 0): Guild {
  const children = { cache: { size: inCategory } };
  const all = [
    ['tickets', { type: ChannelType.GuildCategory, children, isThread: () => false }],
    ...Array.from({ length: channels - 1 }, (_, index) => [`c${index}`, { type: ChannelType.GuildText, isThread: () => false }]),
    ...Array.from({ length: threads }, (_, index) => [`t${index}`, { type: ChannelType.PrivateThread, isThread: () => true }]),
  ];
  return { channels: { cache: new Collection(all as [string, unknown][]) } } as unknown as Guild;
}
const type = (changes: object = {}) => ({ mode: 'channel', categoryId: 'tickets', panel: { channelId: 'c0' }, ...changes }) as unknown as TicketTypeWithPanel;

describe('fullPlace', () => {
  test('is null while there is room, whatever threads there are', () => {
    expect(fullPlace(server(DiscordLimits.channelsPerServer - 1, DiscordLimits.channelsPerCategory - 1, 50), type())).toBeNull();
  });

  test('is the server or the category without room', () => {
    expect(fullPlace(server(DiscordLimits.channelsPerServer, 1), type())).toBe('server');
    expect(fullPlace(server(100, DiscordLimits.channelsPerCategory), type())).toBe('category');
  });

  test("doesn't matter for threads", () => {
    expect(fullPlace(server(DiscordLimits.channelsPerServer, DiscordLimits.channelsPerCategory), type({ mode: 'thread' }))).toBeNull();
  });
});

describe('fullPlaceOf', () => {
  const refused = (code: number, errors?: object) =>
    new DiscordAPIError({ code, message: 'No', errors } as ConstructorParameters<typeof DiscordAPIError>[0], code, 400, 'POST', '', {});

  test("tells from Discord's error what is full", () => {
    expect(fullPlaceOf(refused(RESTJSONErrorCodes.MaximumNumberOfGuildChannelsReached))).toBe('server');
    expect(fullPlaceOf(refused(RESTJSONErrorCodes.MaximumActiveThreads))).toBe('threads');
    const errors = { parent_id: { _errors: [{ code: 'CHANNEL_PARENT_MAX_CHANNELS', message: 'Maximum number of channels in category reached (50)' }] } };
    expect(fullPlaceOf(refused(RESTJSONErrorCodes.InvalidFormBodyOrContentType, errors))).toBe('category');
  });

  test('is null for other problems', () => {
    expect(fullPlaceOf(refused(RESTJSONErrorCodes.MissingPermissions))).toBeNull();
    expect(fullPlaceOf(new Error('No'))).toBeNull();
  });
});
