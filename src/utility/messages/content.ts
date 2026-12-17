import { randomBytes } from 'node:crypto';

import { DiscordLimits } from 'utility/discordLimits';
import { blocksOf, fromBoxlessContent, isBox, SLOT_COMPONENTS } from 'utility/messages/parts';
import type {
  Block,
  BlockType,
  ButtonActionType,
  ButtonColor,
  Content,
  MessageButton,
  MessageContent,
  Picture,
  RoleMode,
  SlotBlock,
} from 'utility/messages/types';

export type * from 'utility/messages/types';
export * from 'utility/messages/parts';

export const BLOCK_TYPES: BlockType[] = ['text', 'pictures', 'divider', 'buttons'];
export const BUTTON_ACTION_TYPES: ButtonActionType[] = ['link', 'message', 'role'];
export const BUTTON_COLORS: ButtonColor[] = ['primary', 'secondary', 'success', 'danger'];
export const ROLE_MODES: RoleMode[] = ['toggle', 'give', 'take'];

/** The most custom messages a server can have, as many as a select lists, which the hidden message of a button is picked from. */
export const MAX_CUSTOM_MESSAGES = DiscordLimits.selectOptions;
/** The most components in a message, everything in it counted. */
export const MAX_MESSAGE_COMPONENTS = 40;
/** The most pictures in one block, which is what Discord shows in one gallery. */
export const MAX_GALLERY_PICTURES = 10;
/** The most files attached to a message, which all uploaded pictures of a message have to fit in. */
export const MAX_MESSAGE_FILES = 10;
export const MAX_NAME_LENGTH = 50;
export const MAX_PICTURE_DESCRIPTION_LENGTH = DiscordLimits.mediaDescriptionLength;
/** Plenty for a link, and short enough to fit in a popup field next to others. */
export const MAX_LINK_LENGTH = 512;
/** The file types Discord shows as pictures. */
export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

export const emptyContent = (): MessageContent => ({ parts: [] });

/** A short random ID for a block, picture or button, unique enough within one message and short enough for custom IDs. */
export const newId = () => randomBytes(5).toString('hex');

/**
 * Content as it's stored, which the bot always writes itself, also as it was before it had boxes, with a fallback for anything that isn't
 * content, so a broken row can't break the panel.
 */
export function asContent(value: unknown): MessageContent {
  if (typeof value !== 'object' || value === null) return emptyContent();
  const content = value as Partial<MessageContent>;
  if (Array.isArray(content.parts)) return { parts: content.parts };
  return fromBoxlessContent<Block>(value) ?? emptyContent();
}

/** How many components a block takes: a text beside something is a section with the text and the thing in it. */
export function blockComponents(block: Block | SlotBlock): number {
  switch (block.type) {
    case 'slot':
      return SLOT_COMPONENTS[block.slot];
    case 'text':
      return block.accessory ? 3 : 1;
    case 'pictures':
    case 'divider':
      return 1;
    case 'buttons':
      return 1 + block.buttons.length;
  }
}

/** How many components the message takes, a box counting itself too, unless it's empty, as an empty box isn't sent. */
export const countComponents = (content: MessageContent) =>
  content.parts.reduce((sum, part) => {
    if (!isBox(part)) return sum + blockComponents(part);
    return part.blocks.length === 0 ? sum : sum + 1 + part.blocks.reduce((inside, block) => inside + blockComponents(block), 0);
  }, 0);

/** How long all texts are together, which Discord limits for the whole message. */
export const countText = (content: MessageContent) => blocksOf(content).reduce((sum, block) => sum + (block.type === 'text' ? block.text.length : 0), 0);

/** Every picture of the message, in order. */
export function picturesOf(content: Content<Block | SlotBlock>): Picture[] {
  return blocksOf(content).flatMap((block) => {
    if (block.type === 'pictures') return block.pictures;
    if (block.type === 'text' && block.accessory?.type === 'picture') return [block.accessory.picture];
    return [];
  });
}

/** Every button of the message, in order. */
export function buttonsOf(content: MessageContent): MessageButton[] {
  return blocksOf(content).flatMap((block) => {
    if (block.type === 'buttons') return block.buttons;
    if (block.type === 'text' && block.accessory?.type === 'button') return [block.accessory.button];
    return [];
  });
}

/** Whether the message has buttons that only work while the bot still has it, which are all but links. */
export const hasBotButtons = (content: MessageContent) => buttonsOf(content).some(({ action }) => action.type !== 'link');

/** The IDs of the uploaded files the message uses, once each. */
export const uploadsOf = (content: MessageContent) => [
  ...new Set(picturesOf(content).flatMap((picture) => ('upload' in picture.source ? [picture.source.upload] : []))),
];

/** How many cards the message has, each of which is a file of its own. */
export const countCards = (content: Content<Block | SlotBlock>) => picturesOf(content).filter((picture) => 'card' in picture.source).length;

/**
 * Whether the message shows nothing, as it has no blocks, or only blocks of pictures or buttons with none left in them, which aren't shown.
 * Empty boxes aren't shown either.
 */
export const isEmptyContent = (content: MessageContent) =>
  blocksOf(content).every((block) => (block.type === 'pictures' && block.pictures.length === 0) || (block.type === 'buttons' && block.buttons.length === 0));

export type ContentProblem = 'empty' | 'components' | 'text' | 'missingFiles' | 'files' | 'fileSize';

/**
 * Why the message can't be posted, or null if it can: Discord takes it, and every uploaded picture it uses is still there.
 * @param fileSizes The sizes of the server's uploaded files, by ID.
 */
export function contentProblem(content: MessageContent, fileSizes: Map<string, number>): ContentProblem | null {
  if (isEmptyContent(content)) return 'empty';
  if (countComponents(content) > MAX_MESSAGE_COMPONENTS) return 'components';
  if (countText(content) > DiscordLimits.messageTextLength) return 'text';
  const uploads = uploadsOf(content);
  if (uploads.some((id) => !fileSizes.has(id))) return 'missingFiles';
  if (uploads.length + countCards(content) > MAX_MESSAGE_FILES) return 'files';
  if (uploads.reduce((sum, id) => sum + (fileSizes.get(id) ?? 0), 0) > DiscordLimits.uploadSize) return 'fileSize';
  return null;
}

/** Whether a text is a link a button can open: a web link, or one into Discord. */
export function isButtonLink(text: string): boolean {
  if (/\s/.test(text)) return false;
  try {
    return ['https:', 'http:', 'discord:'].includes(new URL(text).protocol);
  } catch {
    return false;
  }
}
