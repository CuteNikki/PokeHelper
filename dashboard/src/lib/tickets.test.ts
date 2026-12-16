/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import type { TicketContent } from 'bot/api';

import { blocksOf } from './discord/parts';
import { countComponents } from './message';
import { escapeName, mentionsStaff, openingProblem, ticketExamples, ticketName, ticketTypeProblem } from './tickets';

const values = { number: '0042', type: 'Report a member', user: 'mira' };

describe('ticketName', () => {
  test('fills in its placeholders, however they are written', () => {
    expect(ticketName('{Type} {NUMBER} {user}', values, 'thread')).toBe('Report a member 0042 mira');
    expect(ticketName('{what}-{number}', values, 'thread')).toBe('{what}-0042');
  });

  test('is written like Discord does for a channel', () => {
    expect(ticketName('{type}-{number}', values, 'channel')).toBe('report-a-member-0042');
  });

  test('is the number when nothing is left', () => {
    expect(ticketName('{type}', { ...values, type: ' ' }, 'channel')).toBe('0042');
  });
});

const text = (id: string, value: string | null) => ({ id, type: 'text', text: value, accessory: null }) as const;
const content: TicketContent = {
  parts: [
    {
      id: 'box',
      type: 'box',
      color: null,
      spoiler: false,
      blocks: [text('opening', null), text('hi', 'Hi {Ticket.Staff}'), { id: 'ticketButtons', type: 'slot', slot: 'ticketButtons' }],
    },
  ],
};

test('ticketExamples all have the same parts, with the buttons in other places', () => {
  const examples = ticketExamples(content, 'ticketButtons', ((key: string) => key) as Parameters<typeof ticketExamples>[2]);
  expect(examples.map((example) => example.content.parts.map((part) => part.id))).toEqual([
    ['box'],
    ['box', 'ticketButtons'],
    ['opening', 'hi', 'ticketButtons'],
  ]);
  for (const example of examples) expect(blocksOf(example.content)).toEqual(blocksOf(content));
});

test("the bot's own parts count with all they have", () => {
  expect(countComponents(content)).toBe(1 + 1 + 1 + 3);
});

test('mentionsStaff finds the placeholder and the roles by name', () => {
  expect(mentionsStaff(content, [])).toBe(true);
  expect(mentionsStaff({ parts: [text('a', 'Hey @staff')] }, ['Staff'])).toBe(true);
  expect(mentionsStaff({ parts: [text('a', 'Hey'), text('opening', null)] }, ['Staff'])).toBe(false);
});

test('escapeName keeps a name from being read as formatting', () => {
  expect(escapeName('a_b*c')).toBe('a\\_b\\*c');
});

type Settings = Parameters<typeof openingProblem>[0];
type Answer = Parameters<typeof openingProblem>[1];

describe('openingProblem', () => {
  const answer = { problems: { panelCategory: null, thread: 'noThreads' }, blockedCategories: ['5'] } as unknown as Answer;
  const problem = (mode: string, categoryId: string | null) => openingProblem({ mode, categoryId } as Settings, answer);

  test('is about where tickets would open', () => {
    expect(problem('thread', '5')).toBe('noThreads');
    expect(problem('channel', null)).toBeNull();
    expect(problem('channel', '5')).toBe('permissions');
    expect(problem('channel', '6')).toBeNull();
  });
});

describe('ticketTypeProblem', () => {
  const limits = { text: 100, answer: 90 } as Parameters<typeof ticketTypeProblem>[1];
  const problem = (changes: Partial<Settings>) => ticketTypeProblem({ name: 'Support', message: content, questions: [], ...changes } as Settings, limits);

  test('asks for what is missing', () => {
    expect(problem({})).toBeNull();
    expect(problem({ name: ' ' })).toEqual({ message: 'name' });
    expect(problem({ questions: ['What?', ''] })).toEqual({ message: 'question' });
  });

  test('leaves room for the answers', () => {
    expect(problem({ questions: ['What?'] })).toEqual({ part: 'tooLong', maxText: 10 });
  });
});
