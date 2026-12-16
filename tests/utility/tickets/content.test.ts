import { beforeAll, describe, expect, test } from 'bun:test';

import type { SlotContent } from 'api/types';

import { getTranslate, initI18Next } from 'utility/i18next';
import { blocksOf } from 'utility/messages/content';
import { hasButtonEmoji, simpleText, simpleTitle, withoutButtonEmoji, withText, withTitle } from 'utility/messages/slots';
import { defaultPanelContent, defaultTicketContent, panelContentOf, panelDefaultTexts, ticketContentOf, ticketDefaultTexts } from 'utility/tickets/content';

beforeAll(() => initI18Next());

const slotsOf = (content: SlotContent) => blocksOf(content).flatMap((block) => (block.type === 'slot' ? [block.slot] : []));

describe('what is stored', () => {
  test('is the default message while nothing is, or what is there is no message', () => {
    for (const message of [null, 5, {}, { parts: 'none' }]) {
      expect(ticketContentOf({ message })).toEqual(defaultTicketContent());
      expect(panelContentOf({ message })).toEqual(defaultPanelContent());
    }
  });

  test('always has what it needs', () => {
    expect(slotsOf(ticketContentOf({ message: { parts: [] } }))).toEqual(['ticketAnswers', 'ticketButtons']);
    expect(slotsOf(panelContentOf({ message: { parts: [] } }))).toEqual(['ticketTypes']);
  });
});

test('every text without words in a default message has a default one', () => {
  for (const [content, texts] of [
    [defaultTicketContent(), ticketDefaultTexts(getTranslate('en'))],
    [defaultPanelContent(), panelDefaultTexts(getTranslate('en'))],
  ] as const) {
    const unchanged = blocksOf(content).flatMap((block) => (block.type === 'text' && block.text === null ? [block.id] : []));
    expect(Object.keys(texts).sort()).toEqual(unchanged.sort());
  }
  expect(ticketDefaultTexts(getTranslate('en')).footer).toBe('-# Ticket #{ticket.number} · {ticket.type}');
});

describe('what Discord can change', () => {
  test('is the words of the default messages', () => {
    const panel = withTitle(withText(defaultPanelContent(), 'description', 'Need help?'), 'Support');
    expect(simpleTitle(panel, 100)).toEqual({ text: 'Support' });
    expect(simpleText(panel, 'description', 1000)).toEqual({ text: 'Need help?' });
    expect(simpleTitle(withTitle(panel, null), 100)).toEqual({ text: null });
  });

  test('is nothing that became more than that', () => {
    const panel = defaultPanelContent();
    for (const title of ['# Support', '### Support\nand more', `### ${'a'.repeat(101)}`]) expect(simpleTitle(withText(panel, 'title', title), 100)).toBeNull();
    expect(simpleText(withText(panel, 'description', 'too long'), 'description', 5)).toBeNull();
    expect(simpleText({ parts: [] }, 'opening', 1000)).toBeNull();
  });
});

test('a deleted emoji goes, and a button of only that', () => {
  const button = (id: string, label: string | null) =>
    ({ id, label, emoji: '<:gone:1>', color: 'secondary', action: { type: 'link', url: 'https://example.com' } }) as const;
  const content: SlotContent = {
    parts: [
      { id: 'r', type: 'buttons', buttons: [button('a', 'Rules'), button('b', null)] },
      { id: 't', type: 'text', text: 'Hi', accessory: { type: 'button', button: button('c', null) } },
    ],
  };
  const isGone = (emoji: string) => emoji === '<:gone:1>';
  const without = withoutButtonEmoji(content, isGone);
  expect(without.parts).toEqual([
    { id: 'r', type: 'buttons', buttons: [{ ...button('a', 'Rules'), emoji: null }] },
    { id: 't', type: 'text', text: 'Hi', accessory: null },
  ]);
  expect([hasButtonEmoji(content, isGone), hasButtonEmoji(without, isGone)]).toEqual([true, false]);
});
