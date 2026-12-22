import { describe, expect, test } from 'bun:test';

import { ApiError } from 'api/error';
import { asTicketPanelSettings, asTicketTypeSettings } from 'api/tickets';
import type { TicketPanelSettings, TicketTypeSettings } from 'api/types';

import { defaultPanelContent, defaultTicketContent } from 'utility/tickets/content';

const ROLE = '30000000000000003';
const CHANNEL = '40000000000000004';

const panel = (changes: Record<string, unknown> = {}): TicketPanelSettings => ({
  name: 'Support',
  message: defaultPanelContent(),
  channelId: CHANNEL,
  enabled: true,
  useSelect: false,
  typeIds: ['one', 'two'],
  ...changes,
});

const type = (changes: Record<string, unknown> = {}): TicketTypeSettings => ({
  name: 'Questions',
  emoji: '❓',
  description: null,
  mode: 'channel',
  categoryId: null,
  closedCategoryId: null,
  nameFormat: '{type}-{number}',
  staffRoleIds: [ROLE],
  pingStaff: true,
  maxOpen: 1,
  logChannelId: CHANNEL,
  message: defaultTicketContent(),
  questions: ['What is it about?'],
  autoCloseHours: 24,
  rating: false,
  dmTranscript: true,
  ...changes,
});

const manyIds = Array.from({ length: 11 }, (_, index) => String(BigInt(ROLE) + BigInt(index)));

describe('asTicketPanelSettings', () => {
  test('takes what the page sends, and copies only what it knows', () => {
    expect(asTicketPanelSettings({ ...panel(), messageId: CHANNEL, guildId: 'x' })).toEqual(panel());
  });

  test('takes the name without what is around it', () => {
    expect(asTicketPanelSettings(panel({ name: ' Support ' }))).toEqual(panel());
  });

  test('refuses anything else', () => {
    const others = [
      null,
      {},
      // A panel always has a name
      panel({ name: ' ' }),
      panel({ name: null }),
      // Nobody could open a ticket from it
      panel({ message: { parts: [] } }),
      panel({ message: defaultTicketContent() }),
      panel({ channelId: 'general' }),
      panel({ useSelect: 'yes' }),
      panel({ typeIds: ['one', 'one'] }),
      panel({ typeIds: manyIds }),
    ];
    for (const value of others) expect(() => asTicketPanelSettings(value)).toThrow(new ApiError('invalid'));
  });
});

describe('asTicketTypeSettings', () => {
  test('takes what the page sends, and copies only what it knows', () => {
    expect(asTicketTypeSettings({ ...type(), position: 3, panelId: 'x' })).toEqual(type());
  });

  test('takes a text with nothing in it as none', () => {
    const sent = asTicketTypeSettings(type({ description: ' ', nameFormat: '' }));
    expect([sent.description, sent.nameFormat]).toEqual([null, null]);
  });

  test('refuses anything else', () => {
    const others = [
      null,
      {},
      type({ name: '' }),
      type({ emoji: 'a'.repeat(65) }),
      type({ mode: 'forum' }),
      type({ message: null }),
      type({ message: defaultPanelContent() }),
      type({ categoryId: 'tickets' }),
      type({ closedCategoryId: 'closed' }),
      type({ staffRoleIds: [ROLE, ROLE] }),
      type({ staffRoleIds: manyIds }),
      // Only what can be picked
      type({ maxOpen: 4 }),
      type({ maxOpen: '1' }),
      type({ autoCloseHours: 1 }),
      type({ questions: ['What?', ' '] }),
      type({ questions: Array.from({ length: 6 }, () => 'What?') }),
      type({ rating: null }),
    ];
    for (const value of others) expect(() => asTicketTypeSettings(value)).toThrow(new ApiError('invalid'));
  });
});
