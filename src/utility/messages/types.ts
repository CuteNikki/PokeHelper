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
