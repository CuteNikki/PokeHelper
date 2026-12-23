import { afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { type Client, Collection } from 'discord.js';

import { handleApiRequest } from 'api/server';
import type { AdminFeedbackAnswer, AdminFeedbackItemAnswer, MyFeedbackAnswer, MyFeedbackItemAnswer } from 'api/types';

import * as blacklist from 'database/blacklist';
import * as database from 'database/feedback';

import { loadBlacklist } from 'utility/blacklist';
import * as developers from 'utility/developers';
import { MAX_FEEDBACK_PER_DAY, MAX_FEEDBACK_TEXT, MAX_FEEDBACK_TITLE } from 'utility/feedback/actions';
import { initI18Next } from 'utility/i18next';
import { resetBursts } from 'utility/rateLimit';

const SECRET = 'a-secret';
const DEVELOPER = '10000000000000001';
const USER = '10000000000000002';
const OTHER = '10000000000000003';
const SERVER = '20000000000000001';

const MESSAGE: database.FeedbackMessage = {
  id: 'message',
  feedbackId: 'report',
  authorId: DEVELOPER,
  byDeveloper: true,
  text: 'Which command?',
  status: 'accepted',
  createdAt: new Date(1000),
};
const REPORT: database.FeedbackWithMessages = {
  id: 'report',
  number: 12,
  kind: 'bug',
  status: 'accepted',
  title: 'Wrong level',
  text: 'It says 11.',
  authorId: USER,
  locale: 'de',
  guildId: SERVER,
  website: false,
  waiting: true,
  messages: [MESSAGE],
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

/** What the bot sent whom, and who doesn't take DMs. */
const told: { userId: string; text: string }[] = [];
let closed: string[] = [];

const user = { id: USER, username: 'ash', displayName: 'Ash', displayAvatarURL: () => 'https://cdn.discordapp.com/a.png' };
const client = {
  isReady: () => true,
  guilds: { cache: new Collection() },
  users: {
    send: (userId: string, message: unknown) =>
      closed.includes(userId) ? Promise.reject(new Error('closed')) : Promise.resolve(told.push({ userId, text: JSON.stringify(message) })),
    cache: new Collection([[USER, user]]),
    fetch: (id: string) => (id === USER ? Promise.resolve(user) : Promise.reject(new Error('unknown'))),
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
  blacklist: spyOn(blacklist, 'getActiveEntries').mockResolvedValue([]),
  times: spyOn(database, 'getFeedbackTimesSince').mockResolvedValue([]),
  create: spyOn(database, 'createFeedback').mockResolvedValue({ ...REPORT, messages: [] }),
  get: spyOn(database, 'getFeedback').mockResolvedValue(REPORT),
  mine: spyOn(database, 'getUserFeedback').mockResolvedValue([{ ...REPORT, _count: { messages: 1 } }]),
  list: spyOn(database, 'listFeedback').mockResolvedValue({
    items: [{ ...REPORT, _count: { messages: 1 } }],
    counts: { waiting: 1, open: 30, accepted: 1, done: 0, declined: 0 },
  }),
  reply: spyOn(database, 'addAuthorMessage').mockResolvedValue(REPORT),
  answer: spyOn(database, 'answerFeedback').mockResolvedValue({ feedback: REPORT, isChanged: true }),
  read: spyOn(database, 'setFeedbackRead').mockResolvedValue(true),
  remove: spyOn(database, 'deleteFeedback').mockResolvedValue(true),
  developers: spyOn(developers, 'getDeveloperIds').mockResolvedValue(new Set([DEVELOPER])),
  developer: spyOn(developers, 'isDeveloper').mockImplementation((_client, id) => Promise.resolve(id === DEVELOPER)),
});
let mocks: ReturnType<typeof mockAll>;

beforeAll(() => initI18Next());
beforeEach(() => {
  mocks = mockAll();
  told.length = 0;
  closed = [];
  resetBursts();
});
afterEach(async () => {
  mocks.blacklist.mockResolvedValue([]);
  await loadBlacklist();
  for (const mock of Object.values(mocks)) mock.mockRestore();
});

const input = { kind: 'bug', title: ' Wrong level ', text: 'It says 11.' };

describe('/admin/feedback', () => {
  test('is only for the developers', async () => {
    const answers = await Promise.all([
      ask(USER, 'GET', '/admin/feedback'),
      ask(USER, 'GET', '/admin/feedback/report'),
      ask(USER, 'POST', '/admin/feedback/report', { text: 'Hi', status: 'done' }),
      ask(USER, 'POST', '/admin/feedback/report/read'),
      ask(USER, 'DELETE', '/admin/feedback/report'),
    ]);
    expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403]);
    expect(mocks.answer).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  test('lists a page, filtered, with who wrote them', async () => {
    const { answer } = await ask<AdminFeedbackAnswer>(DEVELOPER, 'GET', '/admin/feedback?kind=bug&state=open&search=ash&page=9');
    // Past the last page is the last page
    expect(answer).toMatchObject({ kind: 'bug', state: 'open', search: 'ash', total: 30, page: 2, pages: 2 });
    expect(answer.items).toHaveLength(1);
    expect(answer.items[0]).toMatchObject({ number: 12, authorId: USER, isWaiting: true, replies: 1 });
    expect(answer.people.map(({ name }) => name)).toEqual(['Ash']);
    expect(mocks.list).toHaveBeenLastCalledWith({ kind: 'bug', state: 'open', search: { text: 'ash', userIds: [USER] } }, 20, 20);
    expect((await ask(DEVELOPER, 'GET', '/admin/feedback?state=nothing')).status).toBe(400);
  });

  test('says where a report came from', async () => {
    const sourceOf = async (more: Partial<database.FeedbackWithMessages>) => {
      mocks.get.mockResolvedValue({ ...REPORT, ...more });
      return (await ask<AdminFeedbackItemAnswer>(DEVELOPER, 'GET', '/admin/feedback/report')).answer.source;
    };
    expect(await sourceOf({})).toEqual({ id: SERVER, name: null });
    expect(await sourceOf({ guildId: null })).toBe('dm');
    expect(await sourceOf({ guildId: null, website: true })).toBe('website');
  });

  test('tells whoever wrote it about an answer and status in one DM, in their language', async () => {
    const { answer } = await ask<AdminFeedbackItemAnswer>(DEVELOPER, 'POST', '/admin/feedback/report', { text: ' Which command? ', status: 'accepted' });
    expect(mocks.answer).toHaveBeenCalledWith('report', DEVELOPER, 'Which command?', 'accepted');
    expect(answer.isDelivered).toBe(true);
    expect(told).toHaveLength(1);
    expect(told[0]!.userId).toBe(USER);
    expect(told[0]!.text).toContain('Bestätigt');
    expect(told[0]!.text).toContain('Which command?');
  });

  test("says when they don't take DMs, and when there was nothing to tell", async () => {
    closed = [USER];
    const send = async (text: string | null) =>
      (await ask<AdminFeedbackItemAnswer>(DEVELOPER, 'POST', '/admin/feedback/report', { text, status: 'accepted' })).answer.isDelivered;
    expect(await send('Hi')).toBe(false);
    closed = [];
    mocks.answer.mockResolvedValue({ feedback: REPORT, isChanged: false });
    expect(await send(null)).toBeNull();
    expect(told).toEqual([]);
  });

  test('takes no unknown status, empty answer or too long one, and says when it is gone', async () => {
    const send = async (body: unknown) => (await ask(DEVELOPER, 'POST', '/admin/feedback/report', body)).status;
    expect(await send({ text: 'Hi', status: 'maybe' })).toBe(400);
    expect(await send({ text: '  ', status: 'done' })).toBe(400);
    expect(await send({ text: 'x'.repeat(MAX_FEEDBACK_TEXT + 1), status: 'done' })).toBe(400);
    expect(mocks.answer).not.toHaveBeenCalled();
    mocks.answer.mockResolvedValue(null);
    expect(await send({ text: 'Hi', status: 'done' })).toBe(404);
  });

  test('can be marked as read without telling anyone, and deleted', async () => {
    expect((await ask(DEVELOPER, 'POST', '/admin/feedback/report/read')).status).toBe(200);
    expect((await ask(DEVELOPER, 'DELETE', '/admin/feedback/report')).status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledWith('report');
    expect(told).toEqual([]);
  });
});

describe('/me/feedback', () => {
  test('sends a report to the developers', async () => {
    const { answer } = await ask<MyFeedbackItemAnswer>(USER, 'POST', '/me/feedback?locale=de', input);
    expect(mocks.create).toHaveBeenCalledWith({
      kind: 'bug',
      title: 'Wrong level',
      text: 'It says 11.',
      authorId: USER,
      locale: 'de',
      guildId: null,
      website: true,
    });
    expect(answer.number).toBe(12);
    expect(told.map(({ userId }) => userId)).toEqual([DEVELOPER]);
  });

  test('falls back to English for a language there is not', async () => {
    await ask(USER, 'POST', '/me/feedback?locale=constructor', input);
    expect(mocks.create.mock.calls[0]![0].locale).toBe('en-US');
  });

  test('takes only what the page sends', async () => {
    const send = async (more: object) => (await ask(USER, 'POST', '/me/feedback', { ...input, ...more })).status;
    expect(await send({ kind: 'praise' })).toBe(400);
    expect(await send({ title: ' ' })).toBe(400);
    expect(await send({ title: 'x'.repeat(MAX_FEEDBACK_TITLE + 1) })).toBe(400);
    expect(await send({ text: 'x'.repeat(MAX_FEEDBACK_TEXT + 1) })).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  test('stops at the most in a day, and says when the next one goes', async () => {
    const first = new Date(Date.now() - 60 * 60 * 1000);
    mocks.times.mockResolvedValue(Array.from({ length: MAX_FEEDBACK_PER_DAY }, () => first));
    expect(await ask(USER, 'POST', '/me/feedback', input)).toEqual({ status: 429, answer: { error: 'feedbackLimit' } });
    expect((await ask<MyFeedbackAnswer>(USER, 'GET', '/me/feedback')).answer.nextAt).toBe(first.getTime() + 24 * 60 * 60 * 1000);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  test("shows someone their own without who answered, and nobody else's", async () => {
    const { answer } = await ask<MyFeedbackItemAnswer>(USER, 'GET', '/me/feedback/report');
    expect(answer.messages).toEqual([{ id: 'message', byDeveloper: true, text: 'Which command?', status: 'accepted', at: 1000 }]);
    expect(JSON.stringify(answer)).not.toContain(DEVELOPER);
    expect((await ask(OTHER, 'GET', '/me/feedback/report')).status).toBe(404);
  });

  test('passes replies on, until there are too many at once', async () => {
    const reply = async () => (await ask(USER, 'POST', '/me/feedback/report', { text: '/rank' })).status;
    expect(await reply()).toBe(200);
    expect(mocks.reply).toHaveBeenCalledWith('report', USER, '/rank');
    expect(told.map(({ userId }) => userId)).toEqual([DEVELOPER]);
    const more = [await reply(), await reply(), await reply(), await reply(), await reply()];
    expect(more).toEqual([200, 200, 200, 200, 429]);
  });

  test('says when a report is gone, and only deletes their own', async () => {
    mocks.reply.mockResolvedValue(null);
    expect((await ask(USER, 'POST', '/me/feedback/report', { text: 'Hi' })).status).toBe(404);
    await ask(USER, 'DELETE', '/me/feedback/report');
    expect(mocks.remove).toHaveBeenCalledWith('report', USER);
  });

  test('is closed for someone on the blacklist, who can still read theirs', async () => {
    mocks.blacklist.mockResolvedValue([{ kind: 'user', targetId: USER, reason: null, expiresAt: null }]);
    await loadBlacklist();
    expect((await ask(USER, 'POST', '/me/feedback', input)).answer).toEqual({ error: 'blacklisted' });
    expect((await ask(USER, 'POST', '/me/feedback/report', { text: 'Hi' })).answer).toEqual({ error: 'blacklisted' });
    expect((await ask(USER, 'GET', '/me/feedback/report')).status).toBe(200);
  });
});
