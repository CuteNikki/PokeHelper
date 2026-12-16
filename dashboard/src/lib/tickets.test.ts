/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { openingProblem, ticketName, ticketPanelText, ticketTypeProblem } from './tickets';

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

describe('ticketPanelText', () => {
  const defaults = { title: 'Open a ticket', description: 'Need help?', disabled: 'Turned off.', placeholder: '', color: 0 };
  const settings = { name: 'Support', title: ' ', description: 'Hi', channelId: '1', enabled: true, useSelect: false, typeIds: [] };

  test("uses the defaults, and says when it's off", () => {
    expect(ticketPanelText(settings, defaults, true)).toBe('### Open a ticket\nHi');
    expect(ticketPanelText(settings, defaults, false)).toBe('### Open a ticket\nHi\n\n-# Turned off.');
  });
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
  const limits = { openingText: 5 } as Answer['limits'];
  const problem = (changes: Partial<Settings>) => ticketTypeProblem({ name: 'Support', openingText: null, questions: [], ...changes } as Settings, limits);

  test('asks for what is missing', () => {
    expect(problem({})).toBeNull();
    expect(problem({ name: ' ' })).toBe('name');
    expect(problem({ openingText: 'Hello!' })).toBe('openingText');
    expect(problem({ questions: ['What?', ''] })).toBe('question');
  });
});
