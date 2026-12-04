import { beforeAll, expect, test } from 'bun:test';
import type { APIButtonComponentWithCustomId, APIContainerComponent, APITextDisplayComponent } from 'discord.js';

import type { Suggestion } from 'database/suggestions';

import { getTranslate, initI18Next } from 'utility/i18next';
import {
  buildSuggestionMessage,
  buildVoterList,
  isVotingOpen,
  nextSuggestionAt,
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

test('the voter list shows both sides with their counts, and pages only past 40 on a side', () => {
  const t = getTranslate('en');
  const ids = (count: number, from: number) => Array.from({ length: count }, (_, index) => String(from + index));
  const short = buildVoterList(suggestion(), { up: ['1', '2'], down: [] }, 0, t);
  expect(parts(short).texts).toContain('For · 2**\n<@1>, <@2>');
  expect(parts(short).texts).toContain('Against · 0**\nNobody yet.');
  expect(parts(short).buttons).toEqual([]);
  expect(short.allowedMentions).toEqual({ parse: [] });

  const second = parts(buildVoterList(suggestion(), { up: ids(45, 1000), down: ids(3, 2000) }, 1, t));
  expect(second.texts).toContain('<@1040>');
  expect(second.texts).not.toContain('<@1039>');
  // The other side has no second page, which says so
  expect(second.texts).toContain('Against · 3**\nAll on earlier pages.');
  expect(second.buttons.length).toBeGreaterThan(0);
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
