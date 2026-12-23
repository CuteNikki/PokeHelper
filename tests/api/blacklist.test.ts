import { afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { type Client, Collection, DiscordAPIError, RESTJSONErrorCodes } from 'discord.js';

import { asBlacklistInput } from 'api/blacklist';
import { handleApiRequest } from 'api/server';
import type { BlacklistAnswer, BlacklistEntryAnswer, MyBlacklistAnswer } from 'api/types';

import * as database from 'database/blacklist';

import { loadBlacklist, MAX_BLACKLIST_APPEAL, MAX_BLACKLIST_DAYS, MAX_BLACKLIST_REASON } from 'utility/blacklist';
import * as developers from 'utility/developers';
import { initI18Next } from 'utility/i18next';

const SECRET = 'a-secret';
const DEVELOPER = '10000000000000001';
const USER = '10000000000000002';
const NOBODY = '10000000000000003';
const BOT = '30000000000000003';
const DAY = 24 * 60 * 60 * 1000;

const ENTRY: database.BlacklistEntry = {
  id: 'entry',
  number: 3,
  kind: 'user',
  targetId: USER,
  name: null,
  moderatorId: DEVELOPER,
  reason: 'Spam',
  expiresAt: null,
  endedAt: null,
  endedById: null,
  endReason: null,
  ending: null,
  appealText: null,
  appealedAt: null,
  appealedById: null,
  appealDeniedAt: null,
  appealDeniedById: null,
  appealAnswer: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

const people = [
  { id: DEVELOPER, username: 'oak', displayName: 'Oak' },
  { id: USER, username: 'ash', displayName: 'Ash' },
].map((user) => ({ ...user, displayAvatarURL: () => 'https://cdn.discordapp.com/a.png' }));

/** Who the bot sent a DM. */
const told: string[] = [];

const client = {
  isReady: () => true,
  user: { id: BOT },
  application: { fetch: () => Promise.resolve({ owner: { id: DEVELOPER } }) },
  guilds: { cache: new Collection() },
  users: {
    send: (id: string) => Promise.resolve(told.push(id)),
    cache: new Collection(people.map((user) => [user.id, user])),
    fetch: (id: string) => {
      const user = people.find((each) => each.id === id);
      return user
        ? Promise.resolve(user)
        : Promise.reject(
            new DiscordAPIError({ code: RESTJSONErrorCodes.UnknownUser, message: 'Unknown User' }, RESTJSONErrorCodes.UnknownUser, 404, 'GET', '', {}),
          );
    },
  },
} as unknown as Client<true>;

async function ask<T = { error?: string }>(userId: string, method: string, path: string, body?: unknown) {
  const request = new Request(`http://bot${path}`, {
    method,
    headers: { Authorization: `Bearer ${SECRET}`, 'X-User-Id': userId },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const response = await handleApiRequest(request, client, SECRET);
  return { status: response.status, answer: (await response.json()) as T };
}

const mockAll = () => ({
  load: spyOn(database, 'getActiveEntries').mockResolvedValue([]),
  list: spyOn(database, 'listBlacklistEntries').mockResolvedValue({ entries: [ENTRY], counts: { active: 1, appeals: 0, over: 2 } }),
  get: spyOn(database, 'getBlacklistEntry').mockResolvedValue(ENTRY),
  others: spyOn(database, 'getOtherEntries').mockResolvedValue([]),
  create: spyOn(database, 'createBlacklistEntry').mockResolvedValue(ENTRY),
  reason: spyOn(database, 'setBlacklistReason').mockResolvedValue(true),
  setEnd: spyOn(database, 'setBlacklistEnd').mockResolvedValue(true),
  end: spyOn(database, 'endBlacklistEntry').mockResolvedValue(true),
  remove: spyOn(database, 'deleteBlacklistEntry').mockResolvedValue(true),
  latest: spyOn(database, 'getLatestUserEntry').mockResolvedValue(ENTRY),
  latestServers: spyOn(database, 'getLatestServerEntries').mockResolvedValue([]),
  appeal: spyOn(database, 'setBlacklistAppeal').mockResolvedValue(true),
  deny: spyOn(database, 'denyBlacklistAppeal').mockResolvedValue(true),
  developers: spyOn(developers, 'getDeveloperIds').mockResolvedValue(new Set([DEVELOPER])),
  developer: spyOn(developers, 'isDeveloper').mockImplementation((_client, id) => Promise.resolve(id === DEVELOPER)),
});
let mocks: ReturnType<typeof mockAll>;

beforeAll(() => initI18Next());
beforeEach(() => {
  mocks = mockAll();
  told.length = 0;
});
afterEach(async () => {
  mocks.load.mockResolvedValue([]);
  await loadBlacklist();
  for (const mock of Object.values(mocks)) mock.mockRestore();
});

const LIST = '/admin/blacklist';
const ITEM = `${LIST}/entry`;
const input = { kind: 'user', id: USER, reason: null, expiresAt: null };

describe('/admin/blacklist', () => {
  test('is only for the developers', async () => {
    const answers = await Promise.all([
      ask(USER, 'GET', LIST),
      ask(USER, 'POST', LIST, input),
      ask(USER, 'GET', ITEM),
      ask(USER, 'PUT', ITEM, { reason: null }),
      ask(USER, 'PUT', `${ITEM}/end`, { expiresAt: null }),
      ask(USER, 'POST', `${ITEM}/lift`, { reason: null, isAppealed: false }),
      ask(USER, 'POST', `${ITEM}/deny`, { reason: null }),
      ask(USER, 'DELETE', ITEM),
    ]);
    expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 403));
    for (const mock of [mocks.list, mocks.get, mocks.create, mocks.reason, mocks.setEnd, mocks.end, mocks.deny, mocks.remove])
      expect(mock).not.toHaveBeenCalled();
  });

  test('lists the entries with who they are about and who made them', async () => {
    const { answer } = await ask<BlacklistAnswer>(DEVELOPER, 'GET', `${LIST}?state=active&search=AS`);
    expect(answer.entries).toHaveLength(1);
    expect(answer.entries[0]).toMatchObject({ number: 3, targetId: USER, moderatorId: DEVELOPER, createdAt: 0, endedAt: null });
    expect(answer.people.map(({ name }) => name).sort()).toEqual(['Ash', 'Oak']);
    expect(answer).toMatchObject({ state: 'active', total: 1, page: 1, pages: 1 });
    // Found by name among the users the bot knows, as their names aren't stored
    expect(mocks.list.mock.calls[0]?.slice(0, 2)).toEqual(['active', { text: 'AS', userIds: [USER] }]);
  });

  test('notes who made an entry, and when it runs out', async () => {
    const expiresAt = Date.now() + DAY;
    const { answer } = await ask<BlacklistEntryAnswer>(DEVELOPER, 'POST', LIST, { ...input, reason: ' Spam ', expiresAt });
    expect(mocks.create).toHaveBeenCalledWith({
      kind: 'user',
      targetId: USER,
      name: null,
      moderatorId: DEVELOPER,
      reason: 'Spam',
      expiresAt: new Date(expiresAt),
    });
    expect(answer).toMatchObject({ id: 'entry', number: 3, isActive: true });
  });

  test("doesn't take the bot, its developers or someone who doesn't exist", async () => {
    const add = async (id: string) => (await ask(DEVELOPER, 'POST', LIST, { ...input, id })).answer.error;
    expect(await add(BOT)).toBe('ownBlacklist');
    expect(await add(DEVELOPER)).toBe('ownBlacklist');
    expect(await add(NOBODY)).toBe('unknownUser');
    expect(mocks.create).not.toHaveBeenCalled();
  });

  test('ends an entry with who did it, why, and whether after an appeal', async () => {
    expect((await ask(DEVELOPER, 'POST', `${ITEM}/lift`, { reason: ' Sorry ', isAppealed: true })).status).toBe(200);
    expect(mocks.end).toHaveBeenCalledWith('entry', DEVELOPER, 'Sorry', true);
  });

  test('turns an appeal down with an answer', async () => {
    expect((await ask(DEVELOPER, 'POST', `${ITEM}/deny`, { reason: 'No' })).status).toBe(200);
    expect(mocks.deny).toHaveBeenCalledWith('entry', DEVELOPER, 'No');
    mocks.deny.mockResolvedValue(false);
    expect((await ask(DEVELOPER, 'POST', `${ITEM}/deny`, { reason: 'No' })).answer.error).toBe('notRunning');
  });

  test("turns down changes to an entry that's over or gone", async () => {
    mocks.end.mockResolvedValue(false);
    mocks.setEnd.mockResolvedValue(false);
    mocks.remove.mockResolvedValue(false);
    mocks.reason.mockResolvedValue(false);
    expect((await ask(DEVELOPER, 'POST', `${ITEM}/lift`, { reason: null, isAppealed: false })).answer.error).toBe('notRunning');
    expect((await ask(DEVELOPER, 'PUT', `${ITEM}/end`, { expiresAt: null })).answer.error).toBe('notRunning');
    expect((await ask(DEVELOPER, 'PUT', ITEM, { reason: null })).answer.error).toBe('gone');
    expect((await ask(DEVELOPER, 'DELETE', ITEM)).answer.error).toBe('gone');
  });
});

test('someone on it only gets to their data', async () => {
  mocks.load.mockResolvedValue([ENTRY]);
  await loadBlacklist();
  expect((await ask(USER, 'GET', '/servers/20000000000000002')).answer.error).toBe('blacklisted');
  expect((await ask(USER, 'POST', '/me/reminders', {})).answer.error).toBe('blacklisted');
  expect((await ask(USER, 'DELETE', '/me/birthday')).answer.error).toBe('blacklisted');
});

describe('/me/blacklist', () => {
  const read = async () => (await ask<MyBlacklistAnswer>(USER, 'GET', '/me/blacklist')).answer;

  test('says why and until when, but not who decided it', async () => {
    const answer = await read();
    expect(answer).toMatchObject({ mine: { reason: 'Spam', createdAt: 0, expiresAt: null, appeal: null, accepted: null }, servers: [] });
    expect(JSON.stringify(answer)).not.toContain(DEVELOPER);
  });

  test('says how an appeal went, until they are on it again', async () => {
    mocks.latest.mockResolvedValue({ ...ENTRY, appealedAt: new Date(1), appealText: 'Sorry', appealDeniedAt: new Date(2), appealAnswer: 'No' });
    expect((await read()).mine?.appeal).toEqual({ text: 'Sorry', at: 1, deniedAt: 2, answer: 'No' });
    mocks.latest.mockResolvedValue({ ...ENTRY, endedAt: new Date(3), ending: 'appealed', endReason: 'Fine' });
    expect(await read()).toMatchObject({ mine: { accepted: { answer: 'Fine' } } });
    mocks.latest.mockResolvedValue({ ...ENTRY, endedAt: new Date(3), ending: 'lifted', endReason: 'Fine' });
    expect(await read()).toMatchObject({ mine: null });
  });

  test('takes one appeal per entry from someone on it, and tells the developers', async () => {
    mocks.load.mockResolvedValue([ENTRY]);
    await loadBlacklist();
    const send = async (text: unknown) => (await ask(USER, 'POST', '/me/blacklist', { serverId: null, text })).answer.error;
    expect(await send(' Sorry ')).toBeUndefined();
    expect(mocks.appeal).toHaveBeenCalledWith('entry', USER, 'Sorry');
    expect(told).toEqual([DEVELOPER]);
    for (const text of ['  ', 5, 'a'.repeat(MAX_BLACKLIST_APPEAL + 1)]) expect(await send(text)).toBe('invalid');
    mocks.appeal.mockResolvedValue(false);
    expect(await send('Again')).toBe('gone');
    mocks.latest.mockResolvedValue(null);
    expect(await send('Not on it')).toBe('gone');
    expect(told).toEqual([DEVELOPER]);
  });
});

describe('/me/blacklist for servers', () => {
  const SERVER = '20000000000000001';
  const OTHER = '20000000000000002';
  const about: database.BlacklistEntry = { ...ENTRY, kind: 'server', targetId: SERVER, name: 'Raid Club' };
  const send = async (serverId: string, managed: string) =>
    (await ask(USER, 'POST', `/me/blacklist?servers=${managed}`, { serverId, text: 'Sorry' })).answer.error;

  test('shows the ones they manage, also when they are not on it themselves', async () => {
    mocks.latest.mockResolvedValue(null);
    mocks.latestServers.mockResolvedValue([about, { ...about, targetId: OTHER, endedAt: new Date(1), ending: 'lifted' }]);
    const { answer } = await ask<MyBlacklistAnswer>(USER, 'GET', `/me/blacklist?servers=${SERVER},${OTHER}`);
    expect(mocks.latestServers).toHaveBeenCalledWith([SERVER, OTHER]);
    expect(answer.mine).toBeNull();
    expect(answer.servers.map(({ id }) => id)).toEqual([SERVER]);
    expect(JSON.stringify(answer)).not.toContain(DEVELOPER);
  });

  test('takes an appeal only for a server they manage, with who wrote it', async () => {
    mocks.latestServers.mockResolvedValue([about]);
    expect(await send(SERVER, OTHER)).toBe('forbidden');
    expect(mocks.appeal).not.toHaveBeenCalled();
    expect(await send(SERVER, SERVER)).toBeUndefined();
    expect(mocks.appeal).toHaveBeenCalledWith('entry', USER, 'Sorry');
    expect(told).toEqual([DEVELOPER]);
  });
});

describe('asBlacklistInput', () => {
  const NOW = 1000;
  const valid = { kind: 'server', id: USER, reason: null, expiresAt: null };

  test('takes what the page sends, with an empty reason as none', () => {
    expect(asBlacklistInput({ ...valid, reason: '  ' }, NOW)).toEqual({ kind: 'server', id: USER, reason: null, expiresAt: null });
    expect(asBlacklistInput({ ...valid, expiresAt: NOW + MAX_BLACKLIST_DAYS * DAY }, NOW).expiresAt).toBe(NOW + MAX_BLACKLIST_DAYS * DAY);
  });

  test("turns down other kinds, what isn't an ID, long reasons, and ends that passed or are too far away", () => {
    for (const changed of [
      { kind: 'channel' },
      { id: 'ash' },
      { reason: 'a'.repeat(MAX_BLACKLIST_REASON + 1) },
      { reason: undefined },
      { expiresAt: undefined },
      { expiresAt: NOW },
      { expiresAt: 'tomorrow' },
      { expiresAt: NOW + MAX_BLACKLIST_DAYS * DAY + 1 },
    ]) {
      expect(() => asBlacklistInput({ ...valid, ...changed }, NOW)).toThrow();
    }
  });
});
