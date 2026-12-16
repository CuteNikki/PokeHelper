import { describe, expect, test } from 'bun:test';

import { ApiError } from 'api/error';
import { asTicketPanelSettings, asTicketTypeSettings } from 'api/tickets';

const ROLE = '30000000000000003';
const CHANNEL = '40000000000000004';

const panel = (changes: Record<string, unknown> = {}) => ({
  name: 'Support',
  title: null,
  description: 'Need help?',
  channelId: CHANNEL,
  enabled: true,
  useSelect: false,
  typeIds: ['one', 'two'],
  ...changes,
});

const type = (changes: Record<string, unknown> = {}) => ({
  name: 'Questions',
  emoji: '❓',
  description: null,
  mode: 'channel',
  categoryId: null,
  nameFormat: '{type}-{number}',
  staffRoleIds: [ROLE],
  pingStaff: true,
  maxOpen: 1,
  logChannelId: CHANNEL,
  openingText: null,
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

  test('takes a text with nothing in it as none, so the panel shows the default', () => {
    expect(asTicketPanelSettings(panel({ name: ' Support ', title: '  ', description: '' }))).toEqual(panel({ title: null, description: null }));
  });

  test('refuses anything else', () => {
    const others = [
      null,
      {},
      // A panel always has a name
      panel({ name: ' ' }),
      panel({ name: null }),
      panel({ title: 5 }),
      panel({ description: 'a'.repeat(4001) }),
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
    expect(asTicketTypeSettings({ ...type(), position: 3, panelId: 'x' })).toEqual(type() as ReturnType<typeof asTicketTypeSettings>);
  });

  test('takes a text with nothing in it as none', () => {
    const sent = asTicketTypeSettings(type({ description: ' ', nameFormat: '', openingText: '\n' }));
    expect([sent.description, sent.nameFormat, sent.openingText]).toEqual([null, null, null]);
  });

  test('refuses anything else', () => {
    const others = [
      null,
      {},
      type({ name: '' }),
      type({ emoji: 'a'.repeat(65) }),
      type({ mode: 'forum' }),
      type({ categoryId: 'tickets' }),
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
