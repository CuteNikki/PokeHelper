import { welcomeButtonsOf } from 'api/content';
import type { SlotBlock, SlotContent, SlotName, WelcomeBlock, WelcomeText } from 'api/types';

import type { Translate } from 'utility/i18next';
import { buildCustomMessage, type LoadedFile, type SlotComponents } from 'utility/messages/build';
import { type Block, type BlockOf, findBlock, mapBlocks, type MessageButton, replaceBlock, replaceBoxes, withSlots } from 'utility/messages/content';
import type { ResponsePayload } from 'utility/response';
import { ThemeColors } from 'utility/theme';

/**
 * Messages of the bot that the dashboard can change all of, besides their slots: the bot's own parts, like the buttons that open tickets.
 * Stored as JSON, or null while they're the default ones. Texts that are null say the default words, in the server's language.
 */

export const textOf = (id: string, written: string | null = null): WelcomeText => ({ id, type: 'text', text: written, accessory: null });
export const dividerOf = (id: string): BlockOf<'divider'> => ({ id, type: 'divider', line: true, spacing: 'small' });
export const slotOf = (name: SlotName): SlotBlock => ({ id: name, type: 'slot', slot: name });
export const inBox = (blocks: (WelcomeText | BlockOf<'divider'> | SlotBlock)[]): SlotContent => ({
  parts: [{ id: 'box', type: 'box', color: null, spoiler: false, blocks }],
});

/** Content as it's stored, with everything it has to have, or the default message for none or anything that isn't content. */
export function asSlotContent(value: unknown, slots: readonly SlotName[], fallback: () => SlotContent): SlotContent {
  const parts = (value as Partial<SlotContent> | null)?.parts;
  return Array.isArray(parts) ? withSlots({ parts }, slots) : fallback();
}

/**
 * Build one of these messages. It pings nobody, as its texts can mention roles, which mustn't ping everyone who has them.
 * @param messageId What its buttons have in their custom IDs in place of a custom message's ID.
 * @param texts What texts that are null say, by their IDs.
 * @param color The color of boxes without one.
 * @param files The cards that were drawn for it, by the IDs its pictures have.
 */
export function buildSlotMessage(
  messageId: string,
  content: SlotContent,
  texts: Record<string, string>,
  slots: SlotComponents = {},
  color: number = ThemeColors.info,
  files: Map<string, LoadedFile> = new Map(),
): ResponsePayload {
  const filled = mapBlocks(content, (block): (Block | SlotBlock)[] => [
    block.type === 'text' ? { ...block, text: block.text ?? texts[block.id] ?? '' } : block,
  ]);
  const colored = replaceBoxes(filled, (box) => ({ ...box, color: box.color ?? color }));
  return buildCustomMessage(messageId, colored, files, false, slots);
}

// Messages that members pick something from begin with a title and a description

export const HEAD_TEXT_ID = { title: 'title', description: 'description' } as const;

/** What a title and description that weren't changed say, by their IDs. */
export const headDefaultTexts = (t: Translate, key: 'tickets.panel' | 'roleMenu.message'): Record<string, string> => ({
  [HEAD_TEXT_ID.title]: asTitle(t(`${key}.title`)),
  [HEAD_TEXT_ID.description]: t(`${key}.description`),
});

// What the settings in Discord change, which is only the words of the default messages

const TITLE_MARK = '### ';
const asTitle = (title: string) => `${TITLE_MARK}${title}`;

/** A text that can be changed in Discord, or null when it isn't in the message anymore or got too long for the popup. */
export function simpleText(content: SlotContent, id: string, maxLength: number): { text: string | null } | null {
  const block = findBlock(content, id)?.block;
  if (block?.type !== 'text' || (block.text !== null && block.text.length > maxLength)) return null;
  return { text: block.text };
}

/** The title without what makes it one, or null when it's more than a title by now. */
export function simpleTitle(content: SlotContent, maxLength: number): { text: string | null } | null {
  const title = simpleText(content, HEAD_TEXT_ID.title, maxLength + TITLE_MARK.length);
  if (!title || title.text === null) return title;
  return title.text.startsWith(TITLE_MARK) && !title.text.includes('\n') ? { text: title.text.slice(TITLE_MARK.length) } : null;
}

/** The content with the words of a text changed, where null are the default ones. */
export const withText = (content: SlotContent, id: string, changed: string | null): SlotContent =>
  replaceBlock(content, id, (block) => (block.type === 'text' ? { ...block, text: changed } : block));

export const withTitle = (content: SlotContent, title: string | null) => withText(content, HEAD_TEXT_ID.title, title && asTitle(title));

/** The content without an emoji on its buttons, as Discord refuses a message with a deleted one. A button of only that emoji goes with it. */
export function withoutButtonEmoji(content: SlotContent, isDeleted: (emoji: string) => boolean): SlotContent {
  const without = (button: MessageButton): MessageButton[] => {
    if (!button.emoji || !isDeleted(button.emoji)) return [button];
    return button.label ? [{ ...button, emoji: null }] : [];
  };
  return mapBlocks(content, (block): (WelcomeBlock | SlotBlock)[] => {
    if (block.type === 'buttons') return [{ ...block, buttons: block.buttons.flatMap(without) }];
    if (block.type !== 'text' || block.accessory?.type !== 'button') return [block];
    const [button] = without(block.accessory.button);
    return [{ ...block, accessory: button ? { type: 'button', button } : null }];
  });
}

/** Whether a button of the content has such an emoji. */
export const hasButtonEmoji = (content: SlotContent, isDeleted: (emoji: string) => boolean) =>
  welcomeButtonsOf(content).some(({ emoji }) => emoji !== null && isDeleted(emoji));
