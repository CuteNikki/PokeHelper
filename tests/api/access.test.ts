import { describe, expect, test } from 'bun:test';

import type { Client } from 'discord.js';

import { requireAccess, requireRecentAccess } from 'api/access';

/** A bot on one server, counting how often Discord is asked about the member, who may manage the server until `allowed` says otherwise. */
function fakeClient(guildId: string) {
  const state = { asked: 0, allowed: true };
  const fetch = () => {
    state.asked++;
    return Promise.resolve({ id: '1', permissions: { has: () => state.allowed } });
  };
  const client = { guilds: { cache: new Map([[guildId, { id: guildId, available: true, members: { fetch } }]]) } } as unknown as Client;
  return { client, state };
}

describe('access', () => {
  test('asks Discord every time for what changes something', async () => {
    const { client, state } = fakeClient('100');
    await requireAccess(client, '100', '1');
    state.allowed = false;
    expect(await requireAccess(client, '100', '1').catch(() => 'refused')).toBe('refused');
    expect(state.asked).toBe(2);
  });

  test('takes a check from the last moments for what changes nothing', async () => {
    const { client, state } = fakeClient('200');
    await requireRecentAccess(client, '200', '1');
    await requireRecentAccess(client, '200', '1');
    expect(state.asked).toBe(1);
  });

  test("doesn't keep a refusal", async () => {
    const { client, state } = fakeClient('300');
    state.allowed = false;
    expect(await requireRecentAccess(client, '300', '1').catch(() => 'refused')).toBe('refused');
    state.allowed = true;
    await requireRecentAccess(client, '300', '1');
    expect(state.asked).toBe(2);
  });
});
