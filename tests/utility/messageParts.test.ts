import { describe, expect, test } from 'bun:test';

import {
  blocksOf,
  findBlock,
  fromBoxlessContent,
  withColor,
  mapBlocks,
  movePart,
  placePart,
  removePart,
  replaceBlock,
  replaceBox,
  type Block,
  type Box,
  type MessageContent,
} from 'utility/messages/content';

const divider = (id: string): Block => ({ id, type: 'divider', line: true, spacing: 'small' });
const box = (id: string, ...blocks: Block[]): Box => ({ id, type: 'box', color: null, spoiler: false, blocks });
/** A message of a divider on its own, then a box of two, then one more on its own. */
const message = (): MessageContent => ({ parts: [divider('a'), box('x', divider('b'), divider('c')), divider('d')] });
/** The IDs of the parts, with a box's as a list after its own. */
const ids = (content: MessageContent | null) =>
  content?.parts.flatMap((part) => (part.type === 'box' ? [part.id, part.blocks.map((block) => block.id)] : [part.id]));

describe('reading', () => {
  test('lists the blocks in order, in boxes or not, and finds one with its box', () => {
    expect(blocksOf(message()).map((block) => block.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(findBlock(message(), 'c')).toEqual({ block: divider('c'), box: box('x', divider('b'), divider('c')) });
    expect(findBlock(message(), 'a')).toEqual({ block: divider('a'), box: null });
    expect(findBlock(message(), 'x')).toBeNull();
  });
});

describe('changing', () => {
  test('changes blocks wherever they are, keeping a box that ends up empty', () => {
    expect(ids(mapBlocks(message(), (block) => (block.id === 'd' ? [block, divider('e')] : [])))).toEqual(['x', [], 'd', 'e']);
    expect(
      findBlock(
        replaceBlock(message(), 'b', (block) => ({ ...block, id: 'B' })),
        'B',
      )?.box?.id,
    ).toBe('x');
    expect(replaceBox(message(), 'x', (changed) => ({ ...changed, color: 1 })).parts[1]).toMatchObject({ color: 1, blocks: [{ id: 'b' }, { id: 'c' }] });
  });

  test('removes a block, or a box with its blocks', () => {
    expect(ids(removePart(message(), 'c'))).toEqual(['a', 'x', ['b'], 'd']);
    expect(ids(removePart(message(), 'x'))).toEqual(['a', 'd']);
    expect(removePart(message(), 'nope')).toEqual(message());
  });

  test('moves a part within its own list, and not past its ends', () => {
    expect(ids(movePart(message(), 'c', -1))).toEqual(['a', 'x', ['c', 'b'], 'd']);
    expect(ids(movePart(message(), 'x', 1))).toEqual(['a', 'd', 'x', ['b', 'c']]);
    expect(movePart(message(), 'b', -1)).toBeNull();
    expect(movePart(message(), 'd', 1)).toBeNull();
  });

  test('places a block into a box or out of it, taking it from where it was', () => {
    expect(ids(placePart(message(), divider('a'), 'x', 1))).toEqual(['x', ['b', 'a', 'c'], 'd']);
    expect(ids(placePart(message(), divider('b'), null, 0))).toEqual(['b', 'a', 'x', ['c'], 'd']);
    expect(ids(placePart(message(), divider('e'), 'x'))).toEqual(['a', 'x', ['b', 'c', 'e'], 'd']);
  });

  test("doesn't put a box into a box, or anything into one that isn't there", () => {
    expect(placePart(message(), box('y'), 'x')).toEqual(message());
    expect(placePart(message(), divider('a'), 'nope')).toEqual(message());
  });
});

describe('withColor', () => {
  test('colors every box, or puts one around a message without any, but not for no color', () => {
    expect(withColor(message(), 2).parts.filter((part) => part.type === 'box')).toMatchObject([{ id: 'x', color: 2 }]);
    const free: MessageContent = { parts: [divider('a')] };
    expect(withColor(free, 2)).toEqual({ parts: [{ ...box('box', divider('a')), color: 2 }] });
    expect(withColor(free, null)).toEqual(free);
    expect(withColor({ parts: [] }, 2)).toEqual({ parts: [] });
  });
});

describe('fromBoxlessContent', () => {
  test('puts all blocks into one box with the color, or none when there were none', () => {
    expect(fromBoxlessContent({ color: 5, blocks: [divider('a')] })).toEqual({ parts: [{ ...box('box', divider('a')), color: 5 }] });
    expect(fromBoxlessContent({ color: 5, blocks: [] })).toEqual({ parts: [] });
    expect(fromBoxlessContent({ parts: [] })).toBeNull();
  });
});
