import { afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, spyOn, test } from 'bun:test';

import { Collection, type BaseInteraction, type Client } from 'discord.js';

import * as database from 'database/blacklist';

import {
  addToBlacklist,
  blacklistProblem,
  changeBlacklistEnd,
  isBlacklistedServer,
  isBlacklistedUser,
  liftBlacklist,
  loadBlacklist,
  runBlacklistJob,
} from 'utility/blacklist';
import { getTranslate, initI18Next } from 'utility/i18next';
import { resetCooldowns } from 'utility/rateLimit';

const USER = '10000000000000001';
const OTHER = '10000000000000002';
const DEVELOPER = '10000000000000003';
const OWNER = '10000000000000004';
const SERVER = '20000000000000001';
const NOW = new Date('2026-06-01T12:00:00Z');
const HOUR = 60 * 60 * 1000;

type Active = Awaited<ReturnType<typeof database.getActiveEntries>>[number];
const active = (kind: database.BlacklistKind, targetId: string, more: Partial<Active> = {}): Active => ({
  kind,
  targetId,
  reason: null,
  expiresAt: null,
  ...more,
});
const input = (kind: database.BlacklistKind, targetId: string) => ({ kind, targetId, moderatorId: DEVELOPER, reason: null, expiresAt: null });

const mockDatabase = () => ({
  load: spyOn(database, 'getActiveEntries').mockResolvedValue([]),
  create: spyOn(database, 'createBlacklistEntry').mockResolvedValue({ id: 'entry' } as database.BlacklistEntry),
  setEnd: spyOn(database, 'setBlacklistEnd').mockResolvedValue(true),
  end: spyOn(database, 'endBlacklistEntry').mockResolvedValue(true),
  name: spyOn(database, 'nameBlacklistedServer').mockResolvedValue({ count: 0 }),
});
let mocks: ReturnType<typeof mockDatabase>;

beforeAll(() => initI18Next());
beforeEach(() => {
  setSystemTime(NOW);
  mocks = mockDatabase();
});
afterEach(async () => {
  mocks.load.mockResolvedValue([]);
  await loadBlacklist();
  for (const mock of Object.values(mocks)) mock.mockRestore();
  resetCooldowns();
  setSystemTime();
});

/** A bot on servers, which notes the ones it left, and what it told whom before and after. */
function botOn(...ids: string[]) {
  const left: string[] = [];
  const told: { userId: string; text: string; hasLeft: boolean }[] = [];
  const send = (userId: string, message: unknown) => Promise.resolve(told.push({ userId, text: JSON.stringify(message), hasLeft: left.length > 0 }));
  const client = { users: { send }, guilds: { cache: new Collection<string, unknown>() } };
  for (const id of ids) {
    client.guilds.cache.set(id, {
      id,
      client,
      name: `Server ${id}`,
      ownerId: OWNER,
      preferredLocale: 'en-US',
      available: true,
      leave: () => Promise.resolve(left.push(id)),
    });
  }
  return { left, told, client: client as unknown as Client };
}

/** What someone is told when they use something, or null if they may. */
function use({ command, customId, userId = USER, guildId = null }: { command?: string; customId?: string; userId?: string; guildId?: string | null }) {
  const interaction = { commandName: command, customId, guildId, user: { id: userId }, isCommand: () => Boolean(command), isMessageComponent: () => !command };
  const problem = blacklistProblem(interaction as unknown as BaseInteraction, getTranslate('en'));
  return problem && JSON.stringify(problem);
}

async function load(...entries: Active[]) {
  mocks.load.mockResolvedValue(entries);
  await loadBlacklist();
}

describe('blacklistProblem', () => {
  test('lets everyone else use the bot', async () => {
    await load(active('user', OTHER), active('server', SERVER));
    expect(use({ command: 'rank' })).toBeNull();
    expect(use({ customId: 'giveaway:enter' })).toBeNull();
  });

  test("says that they can't use it, with why and until when if that's known", async () => {
    await load(active('user', USER, { reason: 'Spam', expiresAt: new Date(NOW.getTime() + HOUR) }), active('user', OTHER));
    for (const notice of [use({ command: 'rank' }), use({ customId: 'giveaway:enter' })]) {
      expect(notice).toContain('Reason:\\n> Spam');
      expect(notice).toContain(`Ends: <t:${(NOW.getTime() + HOUR) / 1000}:`);
    }
    const forGood = use({ command: 'rank', userId: OTHER });
    expect(forGood).not.toContain('Reason');
    expect(forGood).toContain('Ends: **Never**');
  });

  test('also refuses everyone on a server on it', async () => {
    await load(active('server', SERVER));
    expect(use({ command: 'rank', guildId: SERVER })).toContain('This server is on the blacklist');
    expect(use({ command: 'rank', guildId: OTHER })).toBeNull();
  });

  test('keeps /privacy with its buttons, and only those', async () => {
    await load(active('user', USER));
    for (const allowed of [
      { command: 'privacy' },
      { customId: 'privacy:download:user' },
      { customId: 'privacy:delete:user' },
      { customId: 'confirm:privacy-delete-user:yes' },
    ]) {
      expect(use(allowed)).toBeNull();
    }
    for (const refused of [{ command: 'privacy-other' }, { customId: 'confirm:counting-reset:yes' }]) expect(use(refused)).not.toBeNull();
  });
});

test('an entry stops counting the moment it runs out, without being loaded again', async () => {
  await load(active('user', USER, { expiresAt: new Date(NOW.getTime() + HOUR) }), active('server', SERVER, { expiresAt: new Date(NOW.getTime() + HOUR) }));
  setSystemTime(new Date(NOW.getTime() + HOUR - 1));
  expect([isBlacklistedUser(USER), isBlacklistedServer(SERVER)]).toEqual([true, true]);
  setSystemTime(new Date(NOW.getTime() + HOUR));
  expect([isBlacklistedUser(USER), isBlacklistedServer(SERVER)]).toEqual([false, false]);
  expect(use({ command: 'rank' })).toBeNull();
});

describe('changes', () => {
  test('count right away', async () => {
    const { client } = botOn();
    mocks.load.mockResolvedValue([active('user', USER)]);
    await addToBlacklist(client, input('user', USER));
    expect(isBlacklistedUser(USER)).toBe(true);
    expect(isBlacklistedServer(USER)).toBe(false);
    mocks.load.mockResolvedValue([]);
    await liftBlacklist('entry', DEVELOPER, 'Sorry', false);
    expect(isBlacklistedUser(USER)).toBe(false);
    expect(mocks.end).toHaveBeenCalledWith('entry', DEVELOPER, 'Sorry', false);
  });

  test("aren't undone by entries that were read before them", async () => {
    const { client } = botOn();
    let answer: (entries: Active[]) => void = () => {};
    mocks.load.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)) as ReturnType<typeof database.getActiveEntries>);
    const loading = loadBlacklist();
    mocks.load.mockResolvedValue([active('user', USER)]);
    await addToBlacklist(client, input('user', USER));
    answer([]);
    await loading;
    expect(isBlacklistedUser(USER)).toBe(true);
  });

  test("say whether the entry was still active, so one that's over isn't changed", async () => {
    mocks.setEnd.mockResolvedValue(false);
    expect(await changeBlacklistEnd('entry', null)).toBe(false);
  });

  test('leave a server that was put on it, with its name and who did it kept', async () => {
    const { client, left } = botOn(SERVER, OTHER);
    await addToBlacklist(client, input('server', SERVER));
    expect(left).toEqual([SERVER]);
    expect(mocks.create).toHaveBeenCalledWith({ ...input('server', SERVER), name: `Server ${SERVER}` });
  });
});

describe('the owner of a server the bot leaves', () => {
  const load = (more: Partial<Active> = {}) => mocks.load.mockResolvedValue([active('server', SERVER, more)]);

  test('is told why, until when and where to appeal, while the bot can still write to them', async () => {
    const { client, told } = botOn(SERVER);
    load({ reason: 'Scam links', expiresAt: new Date(NOW.getTime() + HOUR) });
    await runBlacklistJob(client);
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ userId: OWNER, hasLeft: false });
    for (const part of [`Server ${SERVER}`, 'Reason:\\n> Scam links', 'Ends: <t:', '/appeal']) expect(told[0]?.text).toContain(part);
  });

  test("isn't told again when it's added right after", async () => {
    const { client, left, told } = botOn(SERVER);
    load();
    await runBlacklistJob(client);
    await runBlacklistJob(client);
    expect(left).toEqual([SERVER, SERVER]);
    expect(told).toHaveLength(1);
  });

  test("doesn't keep the bot there by not taking messages", async () => {
    const { client, left } = botOn(SERVER);
    client.users.send = () => Promise.reject(new Error('Cannot send messages to this user'));
    load();
    await runBlacklistJob(client);
    expect(left).toEqual([SERVER]);
  });
});

test('the job leaves the servers on it that the bot is still on', async () => {
  const { client, left } = botOn(SERVER, OTHER);
  mocks.load.mockResolvedValue([active('server', SERVER)]);
  await runBlacklistJob(client);
  expect(left).toEqual([SERVER]);
});
