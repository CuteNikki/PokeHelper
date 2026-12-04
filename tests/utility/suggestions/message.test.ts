import { beforeAll, expect, test } from 'bun:test';
import type { APIButtonComponentWithCustomId, APIContainerComponent, APITextDisplayComponent } from 'discord.js';

import type { Suggestion } from 'database/suggestions';

import { getTranslate, initI18Next } from 'utility/i18next';
import {
  buildSuggestionMessage,
  buildVoterList,
  isVotingOpen,
  nextSuggestionAt,
  parseVotersCustomId,
  SUGGESTION_BUTTON_ID,
  suggestionThreadName,
} from 'utility/suggestions/message';

beforeAll(() => initI18Next());

const suggestion = (overrides: Partial<Suggestion> = {}): Suggestion => ({
  id: 'id',
  guildId: '1',
  number: 12,
  authorId: '123456789012345678',
  anonymous: false,
  text: 'More Pokémon emojis',
  channelId: '2',
  messageId: '3',
  threadId: null,
  status: 'pending',
  reason: null,
  statusById: null,
  statusAt: null,
  createdAt: new Date('2026-12-04T12:00:00Z'),
  updatedAt: new Date('2026-12-04T12:00:00Z'),
  ...overrides,
});

/** The texts and buttons of a built post. */
function parts(payload: ReturnType<typeof buildSuggestionMessage>) {
  const container = (payload.components?.[0] as { toJSON(): APIContainerComponent }).toJSON();
  const texts = container.components.filter((part): part is APITextDisplayComponent => 'content' in part).map((part) => part.content);
  const row = container.components.find((part) => 'components' in part) as { components: APIButtonComponentWithCustomId[] } | undefined;
  return { texts: texts.join('\n'), buttons: row?.components ?? [] };
}

test('only denied and implemented suggestions are closed for voting', () => {
  expect(isVotingOpen('pending')).toBe(true);
  expect(isVotingOpen('approved')).toBe(true);
  expect(isVotingOpen('planned')).toBe(true);
  expect(isVotingOpen('implemented')).toBe(false);
  expect(isVotingOpen('denied')).toBe(false);
});

test("a thread's name starts with the number, on one line, and fits Discord's 100 characters", () => {
  expect(suggestionThreadName({ number: 3, text: 'Add a\nshiny\n\nchannel' })).toBe('#3 Add a shiny channel');
  const long = suggestionThreadName({ number: 3, text: 'a'.repeat(500) });
  expect(long.length).toBe(100);
  expect(long.endsWith('…')).toBe(true);
});

test('the post names the author, unless it is anonymous, and shows the counts on the vote buttons', () => {
  const t = getTranslate('en');
  const named = parts(buildSuggestionMessage(suggestion(), { up: 4, down: 1 }, t));
  expect(named.texts).toContain('<@123456789012345678>');
  expect(named.buttons.map((button) => [button.custom_id, button.label, Boolean(button.disabled)])).toEqual([
    [SUGGESTION_BUTTON_ID.up, '4', false],
    [SUGGESTION_BUTTON_ID.down, '1', false],
    [SUGGESTION_BUTTON_ID.votes, 'Votes', false],
    [SUGGESTION_BUTTON_ID.manage, 'Manage', false],
  ]);

  const anonymous = parts(buildSuggestionMessage(suggestion({ anonymous: true }), { up: 0, down: 0 }, t));
  expect(anonymous.texts).not.toContain('123456789012345678');
});

test('a decided suggestion shows its status and reason, and only Votes and Manage stay usable', () => {
  const t = getTranslate('en');
  const denied = parts(buildSuggestionMessage(suggestion({ status: 'denied', reason: 'Not this season', statusById: '42' }), { up: 0, down: 3 }, t));
  expect(denied.texts).toContain('Denied');
  expect(denied.texts).toContain('Not this season');
  expect(denied.texts).toContain('<@42>');
  expect(denied.buttons.map((button) => Boolean(button.disabled))).toEqual([true, true, false, false]);
});

test('the voter list shows one side as a numbered list of 10 a page, with page buttons and a button to the other side', () => {
  const t = getTranslate('en');
  const at = new Date('2026-12-04T12:00:00Z');
  const voters = (count: number, from: number) => Array.from({ length: count }, (_, index) => ({ userId: String(from + index), updatedAt: at }));

  const first = buildVoterList(suggestion({ id: 's' }), 'for', voters(12, 1000), { up: 12, down: 3 }, 0, t);
  const { texts, buttons } = parts(first);
  expect(texts).toContain('12 votes for suggestion #12');
  expect(texts).toContain('1. <@1000> ·');
  expect(texts).toContain('10. <@1009> ·');
  expect(texts).not.toContain('<@1010>');
  expect(buttons.find((button) => button.label === 'Page 1/2')).toBeDefined();
  expect(first.allowedMentions).toEqual({ parse: [] });

  const second = parts(buildVoterList(suggestion({ id: 's' }), 'for', voters(12, 1000), { up: 12, down: 3 }, 1, t));
  expect(second.texts).toContain('11. <@1010> ·');

  const empty = buildVoterList(suggestion({ id: 's' }), 'against', [], { up: 12, down: 0 }, 0, t);
  expect(parts(empty).texts).toContain('Nobody voted against it yet.');
});

test("the switch leads to the other side's first page, and every button parses back", () => {
  const t = getTranslate('en');
  const payload = buildVoterList(suggestion({ id: 's' }), 'for', [], { up: 0, down: 3 }, 0, t);
  const container = (payload.components?.[0] as { toJSON(): APIContainerComponent }).toJSON();
  const rows = container.components.filter((part) => 'components' in part) as unknown as { components: APIButtonComponentWithCustomId[] }[];
  const toggle = rows.at(-1)!.components[0]!;
  expect(toggle.label).toBe('Show against · 3');
  expect(parseVotersCustomId(toggle.custom_id)).toEqual({ suggestionId: 's', side: 'against', page: 0 });
  const ids = rows.flatMap((row) => row.components).map((button) => button.custom_id);
  for (const id of ids) expect(parseVotersCustomId(id)).not.toBeNull();
  // Discord refuses a message with two buttons of the same ID, which page buttons leading to the only page would otherwise have
  expect(new Set(ids).size).toBe(ids.length);
  expect(parseVotersCustomId('suggestion:up')).toBeNull();
});

test('a limit lets someone suggest again once the oldest suggestion that counts is out of the time frame', () => {
  const hour = 60 * 60 * 1000;
  const now = Date.parse('2026-12-04T12:00:00Z');
  const ago = (hours: number) => new Date(now - hours * hour);
  const limit = { count: 2, hours: 24 };
  expect(nextSuggestionAt([], limit, now)).toBeNull();
  expect(nextSuggestionAt([ago(1)], limit, now)).toBeNull();
  // Two in the last day: free again when the older of them is a day old
  expect(nextSuggestionAt([ago(5), ago(1)], limit, now)).toEqual(new Date(now + 19 * hour));
  // Three, of which only the newest two count
  expect(nextSuggestionAt([ago(30), ago(5), ago(1)], limit, now)).toEqual(new Date(now + 19 * hour));
  // More than the limit, like from before it was lowered: the next is free when all but one are out
  expect(nextSuggestionAt([ago(10), ago(5), ago(1)], limit, now)).toEqual(new Date(now + 19 * hour));
  expect(nextSuggestionAt([ago(10), ago(5), ago(1)], { count: null, hours: 24 }, now)).toBeNull();
});
