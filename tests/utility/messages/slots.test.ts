import { describe, expect, test } from 'bun:test';

import type { Content, SlotBlock, SlotName, WelcomeBlock } from 'api/types';

import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } from 'discord.js';

import { buildCustomMessage } from 'utility/messages/build';
import { blockComponents, blocksOf, withoutSlot, withoutSlots, withSlots } from 'utility/messages/content';

const slot = (name: SlotName): SlotBlock => ({ id: name, type: 'slot', slot: name });
const text = (id: string) => ({ id, type: 'text', text: id, accessory: null }) as const;
const divider = (id: string) => ({ id, type: 'divider', line: true, spacing: 'small' }) as const;
const box = (...blocks: (WelcomeBlock | SlotBlock)[]) => ({ id: 'box', type: 'box', color: null, spoiler: false, blocks }) as const;
type Parts = Content<WelcomeBlock | SlotBlock>['parts'];
const of = (...parts: Parts): Content<WelcomeBlock | SlotBlock> => ({ parts });

describe('withoutSlot', () => {
  test('takes the divider above with it, and nothing else', () => {
    const content = of(box(text('a'), divider('d1'), slot('ticketAnswers'), divider('d2'), text('b')));
    expect(withoutSlot(content, 'ticketAnswers')).toEqual(of(box(text('a'), divider('d2'), text('b'))));
    expect(withoutSlot(of(text('a'), slot('ticketAnswers')), 'ticketAnswers')).toEqual(of(text('a')));
  });

  test('leaves a message without it alone', () => {
    const content = of(text('a'), divider('d1'));
    expect(withoutSlot(content, 'ticketAnswers')).toBe(content);
  });
});

test('withSlots puts missing ones at the end', () => {
  const content = of(box(slot('ticketButtons')));
  expect(withSlots(content, ['ticketAnswers', 'ticketButtons'])).toEqual(of(box(slot('ticketButtons')), slot('ticketAnswers')));
});

test('withoutSlots leaves only what the server made', () => {
  expect(blocksOf(withoutSlots(of(box(text('a'), slot('ticketButtons')), slot('ticketAnswers'))))).toEqual([text('a')]);
});

test('a slot is built where it is, and one with nothing is left out', () => {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setCustomId('x').setLabel('Close').setStyle(ButtonStyle.Danger));
  const { components } = buildCustomMessage('msg', { parts: [slot('ticketButtons'), text('a'), slot('ticketAnswers')] }, new Map(), false, {
    ticketButtons: [row],
  });
  expect(components!.map((component) => (component as { toJSON(): { type: ComponentType } }).toJSON().type)).toEqual([
    ComponentType.ActionRow,
    ComponentType.TextDisplay,
  ]);
  expect(blockComponents(slot('ticketButtons'))).toBe(3);
});
