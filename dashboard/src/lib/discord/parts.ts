// Made by `bun run site-code` in the bot's folder from src/utility/messages/parts.ts. Don't change it here.
import type { Box, Content, Part, SlotBlock, SlotName } from 'bot/api';

/**
 * Walking and changing a message's parts: blocks on their own and boxes of blocks. Only relative imports and nothing the dashboard can't
 * run, as it uses this file too. Every block and box has an ID unique within the message.
 */

interface Identified {
  id: string;
  type: string;
}

/**
 * How many components a slot takes at most: the types with all their buttons and the note that they're off, the answers, the buttons of a
 * ticket, the list of a menu's roles with the note that it's off, and its 4 rows of buttons with that note.
 */
export const SLOT_COMPONENTS: Record<SlotName, number> = { ticketTypes: 13, ticketAnswers: 1, ticketButtons: 3, roleList: 2, roleButtons: 25 };

export const isSlot = (part: Identified): part is SlotBlock => part.type === 'slot';

export const isBox = <B extends Identified>(part: Part<B>): part is Box<B> => part.type === 'box';

/** Every block of the message, in order, whether it's in a box or not. */
export const blocksOf = <B extends Identified>(content: Content<B>): B[] => content.parts.flatMap((part) => (isBox(part) ? part.blocks : [part]));

export const boxesOf = <B extends Identified>(content: Content<B>): Box<B>[] => content.parts.filter(isBox);

/** The content with each block changed into none, one or more, boxes staying where they are, even when they end up empty. */
export function mapBlocks<B extends Identified, C extends Identified>(content: Content<B>, change: (block: B) => C[]): Content<C> {
  return {
    parts: content.parts.flatMap((part): Part<C>[] => (isBox(part) ? [{ ...part, blocks: part.blocks.flatMap(change) }] : change(part))),
  };
}

/** A block by its ID, with the box it's in, or null if there's none with that ID. */
export function findBlock<B extends Identified>(content: Content<B>, id: string): { block: B; box: Box<B> | null } | null {
  for (const part of content.parts) {
    if (!isBox(part)) {
      if (part.id === id) return { block: part, box: null };
      continue;
    }
    const block = part.blocks.find((candidate) => candidate.id === id);
    if (block) return { block, box: part };
  }
  return null;
}

export const findBox = <B extends Identified>(content: Content<B>, id: string): Box<B> | null => boxesOf(content).find((box) => box.id === id) ?? null;

/** The list a block or box is in: the box's blocks, or the message's parts. */
function listOf<B extends Identified>(content: Content<B>, id: string): { list: Part<B>[]; box: Box<B> | null } | null {
  if (content.parts.some((part) => part.id === id)) return { list: content.parts, box: null };
  const box = boxesOf(content).find((candidate) => candidate.blocks.some((block) => block.id === id));
  return box ? { list: box.blocks, box } : null;
}

/** The content with one list changed: the message's parts, or a box's blocks. */
function withList<B extends Identified>(content: Content<B>, box: Box<B> | null, list: Part<B>[]): Content<B> {
  if (!box) return { parts: list };
  return { parts: content.parts.map((part) => (part === box ? { ...box, blocks: list as B[] } : part)) };
}

/** The content with a block changed, wherever it is. */
export const replaceBlock = <B extends Identified>(content: Content<B>, id: string, change: (block: B) => B): Content<B> =>
  mapBlocks(content, (block) => [block.id === id ? change(block) : block]);

/** The content with a box changed, but not its blocks. */
export const replaceBox = <B extends Identified>(content: Content<B>, id: string, change: (box: Box<B>) => Box<B>): Content<B> => ({
  parts: content.parts.map((part) => (isBox(part) && part.id === id ? change(part) : part)),
});

/** The content with every box changed, but not their blocks. */
export const replaceBoxes = <B extends Identified>(content: Content<B>, change: (box: Box<B>) => Box<B>): Content<B> => ({
  parts: content.parts.map((part) => (isBox(part) ? change(part) : part)),
});

/** A message without boxes in one box with all of its blocks, which is what has a color. */
export const inOneBox = <B extends Identified>(content: Content<B>, color: number | null): Content<B> => ({
  parts: [{ id: 'box', type: 'box', color, spoiler: false, blocks: blocksOf(content) }],
});

/** The content with every box in a color, or with a box around everything for one when it has no box, or without any color with null. */
export function withColor<B extends Identified>(content: Content<B>, color: number | null): Content<B> {
  if (boxesOf(content).length > 0) return replaceBoxes(content, (box) => ({ ...box, color }));
  return color === null || content.parts.length === 0 ? content : inOneBox(content, color);
}

/** The content without any slots, as messages that are all of the server's own making have none. */
export const withoutSlots = <B extends Identified>(content: Content<B>): Content<Exclude<B, SlotBlock>> =>
  mapBlocks(content, (block) => (isSlot(block) ? [] : [block as Exclude<B, SlotBlock>]));

/** The content without a slot that has nothing to show, and without the divider that sets it apart from what's above it. */
export function withoutSlot<B extends Identified>(content: Content<B | SlotBlock>, slot: SlotName): Content<B | SlotBlock> {
  const found = blocksOf(content).find((block) => isSlot(block) && block.slot === slot);
  const at = found && listOf(content, found.id);
  if (!found || !at) return content;
  const before = at.list[at.list.findIndex((part) => part.id === found.id) - 1];
  const without = removePart(content, found.id);
  return before?.type === 'divider' ? removePart(without, before.id) : without;
}

/** The content with every slot it has to have, where one that's missing goes to the end. */
export const withSlots = <B extends Identified>(content: Content<B | SlotBlock>, slots: readonly SlotName[]): Content<B | SlotBlock> =>
  slots
    .filter((slot) => !blocksOf(content).some((block) => isSlot(block) && block.slot === slot))
    .reduce((result, slot) => placePart(result, { id: slot, type: 'slot', slot }, null), content);

/** The content without a block or a box, a box with all its blocks. */
export function removePart<B extends Identified>(content: Content<B>, id: string): Content<B> {
  const found = listOf(content, id);
  if (!found) return content;
  return withList(
    content,
    found.box,
    found.list.filter((part) => part.id !== id),
  );
}

/** The content with a block or box moved up (-1) or down (1) within its list, or null if it can't go further. */
export function movePart<B extends Identified>(content: Content<B>, id: string, by: -1 | 1): Content<B> | null {
  const found = listOf(content, id);
  if (!found) return null;
  const index = found.list.findIndex((part) => part.id === id);
  const other = index + by;
  if (other < 0 || other >= found.list.length) return null;
  const list = [...found.list];
  [list[index], list[other]] = [list[other]!, list[index]!];
  return withList(content, found.box, list);
}

/**
 * The content with a part put into a list at a place: a block into a box by its ID, or anything into the message itself with null.
 * A part already in the message is taken out of where it was first. A box can't go into a box.
 */
export function placePart<B extends Identified>(content: Content<B>, part: Part<B>, boxId: string | null, index?: number): Content<B> {
  if (boxId !== null && isBox(part)) return content;
  const without = removePart(content, part.id);
  const box = boxId === null ? null : findBox(without, boxId);
  if (boxId !== null && !box) return content;
  const list: Part<B>[] = box ? box.blocks : without.parts;
  return withList(without, box, list.toSpliced(index ?? list.length, 0, part));
}

/**
 * Content as it was stored before it had boxes, `{ color, blocks }` with all blocks in one box, as the content it is now: that box, or
 * nothing when it had no blocks. Null when the value isn't that.
 */
export function fromBoxlessContent<B extends Identified>(value: object): Content<B> | null {
  const old = value as { color?: unknown; blocks?: unknown };
  if (!Array.isArray(old.blocks)) return null;
  if (old.blocks.length === 0) return { parts: [] };
  const color = typeof old.color === 'number' ? old.color : null;
  return { parts: [{ id: 'box', type: 'box', color, spoiler: false, blocks: old.blocks as B[] }] };
}
