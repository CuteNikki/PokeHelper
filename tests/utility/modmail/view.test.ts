import { beforeAll, describe, expect, test } from 'bun:test';
import type { Guild, User } from 'discord.js';

import { getTranslate, initI18Next } from 'utility/i18next';
import { buildGoodbye, buildServerQuestion, buildTalkCard, MODMAIL_ID, NO_MESSAGE } from 'utility/modmail/view';
import type { ResponsePayload } from 'utility/response';

beforeAll(() => initI18Next());

const server = (id: string, name = `Server ${id}`) => ({ id, name }) as Guild;
const user = { id: '1', displayName: 'Sam_', createdAt: new Date(0), displayAvatarURL: () => 'https://example.com/a.png' } as unknown as User;
const talk = { id: 't1', number: 3, userId: '1', status: 'open', startedById: null, claimedById: null, closedById: null, closeReason: null } as const;

const json = (payload: ResponsePayload) => JSON.stringify((payload.components as { toJSON: () => unknown }[]).map((component) => component.toJSON()));

describe('buildServerQuestion', () => {
  const t = getTranslate('en');

  test('asks before sending to the only server', () => {
    expect(json(buildServerQuestion([server('7')], '55', t))).toContain(`${MODMAIL_ID.send}55:7`);
  });

  const servers = (length: number) => Array.from({ length }, (_, index) => server(String(index)));

  test('has a select for several servers, without pages while they fit', () => {
    const question = json(buildServerQuestion(servers(25), '55', t));
    expect(question).toContain(`${MODMAIL_ID.pick}55`);
    expect(question.match(/"value":/g)).toHaveLength(25);
    expect(question).not.toContain(MODMAIL_ID.page);
  });

  test('has pages for more servers than fit, which together have every one', () => {
    const values = [0, 1].map((page) => json(buildServerQuestion(servers(30), '55', t, page)).match(/"value":"\d+"/g) ?? []);
    expect(values.map((page) => page.length)).toEqual([25, 5]);
    expect(new Set(values.flat()).size).toBe(30);
    expect(json(buildServerQuestion(servers(30), '55', t))).toContain(`${MODMAIL_ID.page}55:1:next`);
  });

  test('shows the last page when the one asked for is gone', () => {
    expect(json(buildServerQuestion(servers(30), '55', t, 9))).toContain('Page 2/2');
  });

  test('has a select for one server too when there is no message to send yet', () => {
    expect(json(buildServerQuestion([server('7')], NO_MESSAGE, t))).toContain(`${MODMAIL_ID.pick}${NO_MESSAGE}`);
  });
});

describe('buildTalkCard', () => {
  const t = getTranslate('en');

  test('has buttons only while the conversation is open', () => {
    expect(json(buildTalkCard(talk, user, null, 0, t))).toContain(MODMAIL_ID.claim);
    expect(json(buildTalkCard({ ...talk, status: 'closed' }, user, null, 0, t))).not.toContain(MODMAIL_ID.prefix);
  });

  test('only pings the roles it is given', () => {
    expect(buildTalkCard(talk, user, null, 0, t, ['9']).allowedMentions).toEqual({ roles: ['9'] });
    expect(buildTalkCard(talk, user, null, 0, t).allowedMentions).toEqual({ roles: [] });
  });
});

describe('buildGoodbye', () => {
  const t = getTranslate('en');
  const closed = { ...talk, closedById: '2', closeReason: 'All done' };

  test('asks for a rating only when the server wants one', () => {
    expect(json(buildGoodbye(server('7'), closed, { rating: true, isBlocked: false }, t))).toContain(`${MODMAIL_ID.rate}t1:5`);
    expect(json(buildGoodbye(server('7'), closed, { rating: false, isBlocked: false }, t))).not.toContain(MODMAIL_ID.rate);
  });

  test("doesn't ask someone who was blocked to rate it or write again", () => {
    const text = json(buildGoodbye(server('7'), closed, { rating: true, isBlocked: true }, t));
    expect(text).not.toContain(MODMAIL_ID.rate);
    expect(text).not.toContain(t('modmail.closed.again'));
    expect(text).toContain('All done');
  });
});
