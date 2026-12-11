import { randomBytes } from 'node:crypto';

import { DiscordLimits } from 'utility/discordLimits';

/**
 * What a custom message is made of: blocks shown one under the other in a box, with an optional color bar.
 * Kept as JSON on the message, the draft staff edit and the version members see, so posting copies one to the other.
 */
export interface MessageContent {
  /** The color of the bar at the box's side, or null for none. */
  color: number | null;
  blocks: Block[];
}

/** Where a picture comes from: a file uploaded to the bot, by its ID, or a link. */
export type PictureSource = { upload: string } | { url: string };

export interface Picture {
  id: string;
  source: PictureSource;
  /** What screen readers read out. */
  description: string | null;
  spoiler: boolean;
}

export type ButtonColor = 'primary' | 'secondary' | 'success' | 'danger';
/** What a role button does: give the role or take it back, depending on whether they have it, or only one of the two. */
export type RoleMode = 'toggle' | 'give' | 'take';

/** What a button does: open a link, show another custom message only to whoever clicks, or give or take a role. */
export type ButtonAction = { type: 'link'; url: string } | { type: 'message'; messageId: string } | { type: 'role'; roleId: string; mode: RoleMode };
export type ButtonActionType = ButtonAction['type'];

export interface MessageButton {
  id: string;
  /** A button has a label, an emoji, or both. */
  label: string | null;
  emoji: string | null;
  /** Link buttons are always grey, which Discord decides. */
  color: ButtonColor;
  action: ButtonAction;
}

/** What can be beside a text: a small picture, or a button. */
export type TextAccessory = { type: 'picture'; picture: Picture } | { type: 'button'; button: MessageButton };

export type Block =
  | { id: string; type: 'text'; text: string; accessory: TextAccessory | null }
  | { id: string; type: 'pictures'; pictures: Picture[] }
  | { id: string; type: 'divider'; line: boolean; spacing: DividerSpacing }
  | { id: string; type: 'buttons'; buttons: MessageButton[] };

export type BlockType = Block['type'];
export type DividerSpacing = 'small' | 'large';
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;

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

export const emptyContent = (): MessageContent => ({ color: null, blocks: [] });

/** A short random ID for a block, picture or button, unique enough within one message and short enough for custom IDs. */
export const newId = () => randomBytes(5).toString('hex');

/** Content as it's stored, which the bot always writes itself, with a fallback for anything that isn't, so a broken row can't break the panel. */
export function asContent(value: unknown): MessageContent {
  if (typeof value !== 'object' || value === null) return emptyContent();
  const content = value as Partial<MessageContent>;
  return { color: typeof content.color === 'number' ? content.color : null, blocks: Array.isArray(content.blocks) ? content.blocks : [] };
}

/** How many components a block takes: a text beside something is a section with the text and the thing in it. */
export function blockComponents(block: Block): number {
  switch (block.type) {
    case 'text':
      return block.accessory ? 3 : 1;
    case 'pictures':
    case 'divider':
      return 1;
    case 'buttons':
      return 1 + block.buttons.length;
  }
}

/** How many components the message takes, with the box all blocks are in. */
export const countComponents = (content: MessageContent) => 1 + content.blocks.reduce((sum, block) => sum + blockComponents(block), 0);

/** How long all texts are together, which Discord limits for the whole message. */
export const countText = (content: MessageContent) => content.blocks.reduce((sum, block) => sum + (block.type === 'text' ? block.text.length : 0), 0);

/** Every picture of the message, in order. */
export function picturesOf(content: MessageContent): Picture[] {
  return content.blocks.flatMap((block) => {
    if (block.type === 'pictures') return block.pictures;
    if (block.type === 'text' && block.accessory?.type === 'picture') return [block.accessory.picture];
    return [];
  });
}

/** Every button of the message, in order. */
export function buttonsOf(content: MessageContent): MessageButton[] {
  return content.blocks.flatMap((block) => {
    if (block.type === 'buttons') return block.buttons;
    if (block.type === 'text' && block.accessory?.type === 'button') return [block.accessory.button];
    return [];
  });
}

/** The IDs of the uploaded files the message uses, once each. */
export const uploadsOf = (content: MessageContent) => [
  ...new Set(picturesOf(content).flatMap((picture) => ('upload' in picture.source ? [picture.source.upload] : []))),
];

/** Whether the message shows nothing, as it has no blocks, or only blocks of pictures or buttons with none left in them, which aren't shown. */
export const isEmptyContent = (content: MessageContent) =>
  content.blocks.every((block) => (block.type === 'pictures' && block.pictures.length === 0) || (block.type === 'buttons' && block.buttons.length === 0));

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
  if (uploads.length > MAX_MESSAGE_FILES) return 'files';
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
