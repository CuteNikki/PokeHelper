import type { Card } from '../cards/card';

/**
 * A box that blocks are shown in, Discord's container, with an optional color bar. Boxes don't go in boxes.
 * @template B What its blocks are, which welcome messages have a little differently.
 */
export interface Box<B = Block> {
  id: string;
  type: 'box';
  /** The color of the bar at its side, or null for none (for welcome messages, the one of their kind). */
  color: number | null;
  /** Whether it's hidden until clicked. */
  spoiler: boolean;
  blocks: B[];
}

/** What a message has one under the other: blocks on their own, and boxes of blocks. */
export type Part<B = Block> = B | Box<B>;

/** A message's parts, in order. */
export interface Content<B = Block> {
  parts: Part<B>[];
}

/**
 * What a custom message is made of. Kept as JSON on the message, the draft staff edit and the version members see, so posting copies one
 * to the other.
 */
export type MessageContent = Content<Block>;

/** Where a picture comes from: a file uploaded to the bot, by its ID, or a link. */
/** A picture uploaded to the bot, a link, or a card the bot draws for each member, which only welcome and leave messages have. */
export type PictureSource = { upload: string } | { url: string } | { card: Card };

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

/** Something of the bot's own that a message has to have, like the buttons of a ticket. */
export type SlotName = 'ticketTypes' | 'ticketAnswers' | 'ticketButtons' | 'roleList' | 'roleButtons';

/** Where in a message that is. It can be moved, but not changed or taken out. */
export interface SlotBlock {
  id: string;
  type: 'slot';
  slot: SlotName;
}

export type BlockType = Block['type'];
export type DividerSpacing = 'small' | 'large';
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;
