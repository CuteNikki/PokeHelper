import { describe, expect, test } from 'bun:test';

import { asLogSettings } from 'api/logs';

import { LOG_EVENTS, LOG_GROUPS } from 'utility/logs/events';

const CHANNEL = '10000000000000001';
const settings = {
  enabled: true,
  defaultChannelId: CHANNEL,
  channels: { messages: null, members: CHANNEL, moderation: null, server: null, voice: null, giveaways: null },
  disabledGroups: ['voice'],
  disabledEvents: ['messageEdited', 'voiceMoved'],
  ignoredChannels: [],
  ignoredRoles: [CHANNEL],
};

describe('asLogSettings', () => {
  test('takes what the page sends, with the events in their order', () => {
    expect(asLogSettings(settings)).toEqual(settings as ReturnType<typeof asLogSettings>);
    expect(asLogSettings({ ...settings, disabledEvents: ['voiceMoved', 'messageEdited'] }).disabledEvents).toEqual(['messageEdited', 'voiceMoved']);
  });

  test('refuses events, channels and lists that make no sense', () => {
    for (const wrong of [
      { disabledEvents: ['nope'] },
      { disabledGroups: ['nope'] },
      { disabledEvents: ['channels', 'channels'] },
      { channels: {} },
      { defaultChannelId: 'x' },
      { ignoredRoles: 'all' },
    ]) {
      expect(() => asLogSettings({ ...settings, ...wrong })).toThrow();
    }
  });
});

test('the dashboard lists every event there is', async () => {
  // By a path, as the dashboard is a package of its own
  const { LOG_EVENTS: listed } = (await import(new URL('../../dashboard/src/lib/logs.ts', import.meta.url).href)) as { LOG_EVENTS: object };
  expect(Object.keys(listed)).toEqual([...LOG_GROUPS]);
  expect(listed).toEqual(LOG_EVENTS);
});
