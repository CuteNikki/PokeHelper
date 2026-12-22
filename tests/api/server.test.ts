import { beforeAll, describe, expect, test } from 'bun:test';

import { type Client, DiscordAPIError, RESTJSONErrorCodes } from 'discord.js';

import { handleApiRequest } from 'api/server';

import { initI18Next } from 'utility/i18next';
import { wantedTheme } from 'utility/profileTheme';

beforeAll(() => initI18Next());

const SECRET = 'a-secret';
const USER = '10000000000000001';
const GUILD = '20000000000000002';
const BOT = '30000000000000003';

/** A bot on one server, where the member has the permissions given, isn't there (null), or can't be asked about (undefined). */
function fakeClient({ member, available = true, ready = true }: { member?: string[] | null; available?: boolean; ready?: boolean } = {}) {
  const fetch = () => {
    if (member === undefined) return Promise.reject(new Error('Discord is down'));
    if (member === null)
      return Promise.reject(
        new DiscordAPIError({ code: RESTJSONErrorCodes.UnknownMember, message: 'Unknown Member' }, RESTJSONErrorCodes.UnknownMember, 404, 'GET', '', {}),
      );
    return Promise.resolve({ id: USER, permissions: { has: (name: string) => member.includes(name) } });
  };
  const guild = { id: GUILD, available, members: { fetch } };
  return {
    isReady: () => ready,
    readyAt: new Date(0),
    ws: { ping: -1 },
    user: { id: BOT },
    guilds: { cache: new Map([[GUILD, guild]]) },
  } as unknown as Client<true>;
}

async function ask(path: string, client: Client, headers: Record<string, string> = {}) {
  const request = new Request(`http://bot${path}`, { headers: { Authorization: `Bearer ${SECRET}`, 'X-User-Id': USER, ...headers } });
  const response = await handleApiRequest(request, client, SECRET);
  return [response.status, ((await response.json()) as { error?: string }).error];
}

describe('handleApiRequest', () => {
  test('answers only with the secret', async () => {
    for (const Authorization of ['', SECRET, 'Bearer nope', `Bearer ${SECRET}x`]) {
      expect(await ask(`/servers/${GUILD}/welcome`, fakeClient({ member: ['ManageGuild'] }), { Authorization })).toEqual([401, 'unauthorized']);
    }
  });

  test('refuses someone who may not manage the server', async () => {
    expect(await ask(`/servers/${GUILD}/welcome`, fakeClient({ member: ['ManageMessages'] }))).toEqual([403, 'forbidden']);
    expect(await ask(`/servers/${GUILD}`, fakeClient({ member: null }))).toEqual([403, 'forbidden']);
  });

  test('tells an outage from not being allowed', async () => {
    expect(await ask(`/servers/${GUILD}`, fakeClient())).toEqual([503, 'unavailable']);
    expect(await ask(`/servers/${GUILD}`, fakeClient({ member: ['ManageGuild'], available: false }))).toEqual([503, 'unavailable']);
    expect(await ask(`/servers/${GUILD}`, fakeClient({ ready: false }))).toEqual([503, 'unavailable']);
  });

  test('turns on only what can be turned on', async () => {
    const client = fakeClient({ member: ['ManageGuild'] });
    for (const feature of ['messages', 'nope', 'constructor']) {
      const request = new Request(`http://bot/servers/${GUILD}/features/${feature}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${SECRET}`, 'X-User-Id': USER },
        body: JSON.stringify({ enabled: true }),
      });
      expect((await handleApiRequest(request, client, SECRET)).status).toBe(404);
    }
    expect(await ask(`/servers/${GUILD}/features/leveling`, client)).toEqual([404, 'notFound']);
  });

  test('says how the bot is doing', async () => {
    const client = fakeClient();
    const response = await handleApiRequest(new Request('http://bot/status', { headers: { Authorization: `Bearer ${SECRET}` } }), client, SECRET);
    // The theme of the day, as no theme is picked by hand here
    expect(await response.json()).toEqual({ ping: null, since: new Date(0).toISOString(), servers: 1, theme: wantedTheme(client, null) });
    expect(await ask('/status', fakeClient({ ready: false }))).toEqual([503, 'unavailable']);
  });

  test("doesn't need someone for a leaderboard, but a server", async () => {
    const request = (path: string) =>
      handleApiRequest(new Request(`http://bot${path}`, { headers: { Authorization: `Bearer ${SECRET}` } }), fakeClient(), SECRET);
    expect((await request('/leaderboards/30000000000000003/leveling')).status).toBe(404);
    expect((await request('/leaderboards/30000000000000003/counting')).status).toBe(404);
    expect((await request(`/leaderboards/${GUILD}/nothing`)).status).toBe(404);
    // Not an ID or a short address
    expect((await request('/leaderboards/some_where/leveling')).status).toBe(404);
    expect((await request(`/servers/${GUILD}`)).status).toBe(400);
  });

  test('refuses what it does not know', async () => {
    const client = fakeClient({ member: ['ManageGuild'] });
    expect(await ask('/', client)).toEqual([404, 'notFound']);
    expect(await ask('/servers/30000000000000003', client)).toEqual([404, 'notFound']);
    expect(await ask(`/servers/${GUILD}/nothing`, client)).toEqual([404, 'notFound']);
    expect(await ask(`/servers/${GUILD}/welcome/test/more`, client)).toEqual([404, 'notFound']);
    expect(await ask(`/servers/${GUILD}`, client, { 'X-User-Id': 'me' })).toEqual([400, 'invalid']);
  });
});
