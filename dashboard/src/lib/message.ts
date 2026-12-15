import type {
  Box as BoxOf,
  MessageButton,
  Picture,
  WelcomeAnswer,
  WelcomeBlock as Block,
  WelcomeContent as MessageContent,
  WelcomeKind as MessageKind,
  WelcomeMessageInput as MessageSettings,
  WelcomeMessages as ServerSettings,
} from 'bot/api';

import { blocksOf, isBox } from '@/lib/discord/parts';
import { isPictureSource } from '@/lib/placeholders';

export type { Block, MessageButton, MessageContent, MessageKind, MessageSettings, Picture, ServerSettings };
export type { ButtonAction, ButtonColor } from 'bot/api';
export type Box = BoxOf<Block>;
export type Part = MessageContent['parts'][number];
export type BlockType = Block['type'];
/** What can be added: a block, or a box for blocks. */
export type PartType = BlockType | 'box';

export const KIND_NAMES: MessageKind[] = ['welcome', 'leave'];
export const TAB_NAMES: Record<MessageKind, string> = { welcome: 'Welcome', leave: 'Leave' };

/** Discord's limits: the text of a whole message, its parts, the pictures in one gallery and the buttons in one row. */
export const MAX_TEXT = 4000;
export const MAX_PARTS = 40;
export const MAX_PICTURES = 10;
export const MAX_BUTTONS = 5;
export const MAX_BUTTON_LABEL = 80;
/** The bot's limit for links. */
export const MAX_LINK = 512;

const ID_LENGTH = 8;
/** An ID for a part. Not crypto.randomUUID, which browsers only have on https. */
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(ID_LENGTH / 2)), (byte) => byte.toString(16).padStart(2, '0')).join('');

export const newPicture = (url: string, id = newId()): Picture => ({ id, source: { url }, description: null, spoiler: false });
export const newButton = (): MessageButton => ({ id: newId(), label: 'New button', emoji: null, color: 'secondary', action: { type: 'link', url: '' } });

/** The link or placeholder of a picture. Uploads aren't possible here yet. */
export const sourceOf = (picture: Picture) => ('url' in picture.source ? picture.source.url : '');

export const newBox = (blocks: Block[] = []): Box => ({ id: newId(), type: 'box', color: null, spoiler: false, blocks });

export function newBlock(type: BlockType): Block {
  const id = newId();
  switch (type) {
    case 'text':
      return { id, type, text: '', accessory: null };
    case 'pictures':
      return { id, type, pictures: [newPicture('{server.banner}')] };
    case 'divider':
      return { id, type, line: true, spacing: 'small' };
    case 'buttons':
      return { id, type, buttons: [newButton()] };
  }
}

const picturesOf = (content: MessageContent) =>
  blocksOf(content).flatMap((block) => {
    if (block.type === 'pictures') return block.pictures;
    return block.type === 'text' && block.accessory?.type === 'picture' ? [block.accessory.picture] : [];
  });

const buttonsOf = (content: MessageContent) =>
  blocksOf(content).flatMap((block) => {
    if (block.type === 'buttons') return block.buttons;
    return block.type === 'text' && block.accessory?.type === 'button' ? [block.accessory.button] : [];
  });

/** Every text that was written, which can have placeholders. */
export const textsOf = (content: MessageContent) => blocksOf(content).flatMap((block) => (block.type === 'text' && block.text !== null ? [block.text] : []));

/** How many of Discord's parts a block takes: a text beside something is three, and a row counts with its buttons. */
function componentsOf(block: Block) {
  if (block.type === 'text') return block.accessory ? 3 : 1;
  return block.type === 'buttons' ? 1 + block.buttons.length : 1;
}

/** How many of Discord's parts the message takes: a box is one too, unless it's empty, as it's left out then. */
export const countComponents = (content: MessageContent) =>
  content.parts.reduce((sum, part) => {
    if (!isBox(part)) return sum + componentsOf(part);
    return part.blocks.length === 0 ? sum : sum + 1 + part.blocks.reduce((inside, block) => inside + componentsOf(block), 0);
  }, 0);

/** Links a button can open, like the bot takes them. */
const isButtonLink = (link: string) => !/\s/.test(link.trim()) && URL.canParse(link) && ['https:', 'http:', 'discord:'].includes(new URL(link).protocol);

/** Why a message can't be saved or posted yet, or null if it can. The bot checks it again. */
export function messageProblem(content: MessageContent) {
  // Like the bot, which leaves out what shows nothing
  const isEmpty = blocksOf(content).every((block) => {
    if (block.type === 'text') return block.text?.trim() === '';
    if (block.type === 'pictures') return block.pictures.length === 0;
    return block.type === 'buttons' && block.buttons.length === 0;
  });
  if (isEmpty) return 'The message is empty.';
  if (textsOf(content).reduce((sum, text) => sum + text.length, 0) > MAX_TEXT) return `The text is longer than ${MAX_TEXT.toLocaleString('en')} characters.`;
  if (countComponents(content) > MAX_PARTS) return 'It has more parts than Discord allows.';
  if (picturesOf(content).some((picture) => !isPictureSource(sourceOf(picture)))) return 'A picture needs a link that starts with https://.';
  const buttons = buttonsOf(content);
  if (buttons.some((button) => !button.label?.trim() && !button.emoji)) return 'A button has no label.';
  if (buttons.some(({ action }) => action.type === 'link' && !isButtonLink(action.url))) return 'A button needs a link, like https://example.com.';
  if (buttons.some(({ action }) => action.type === 'role' && !action.roleId)) return 'A button has no role yet.';
  return null;
}

/** Why the settings can't be saved yet, or null if they can. */
export function problemOf(settings: ServerSettings) {
  for (const kind of KIND_NAMES) {
    const problem = messageProblem(settings[kind].content);
    if (problem) return `${TAB_NAMES[kind]}: ${problem}`;
  }
  return null;
}

export interface Example {
  name: string;
  description: string;
  content: MessageContent;
}

const text = (id: string, value: string): Block => ({ id, type: 'text', text: value, accessory: null });
const box = (id: string, color: number | null, blocks: Block[]): Box => ({ id, type: 'box', color, spoiler: false, blocks });

const EXAMPLES: Record<MessageKind, Example[]> = {
  welcome: [
    { name: 'One line', description: 'Short, for busy servers', content: { parts: [text('line', 'Welcome to **{server}**, {user}!')] } },
    {
      name: 'First steps',
      description: 'A picture, where to go first and a button',
      content: {
        parts: [
          box('steps-box', 0x3b4cca, [
            { id: 'steps-banner', type: 'pictures', pictures: [newPicture('{server.banner}', 'steps-picture')] },
            text('steps-title', '# Welcome to {server}!\nGood to have you here, {user}.'),
            { id: 'steps-divider', type: 'divider', line: true, spacing: 'small' },
            text('steps-list', '**Your first steps**\n- Read the rules in {server.rules}\n- Pick your starter\n- Say hi to the other trainers'),
          ]),
          {
            id: 'steps-buttons',
            type: 'buttons',
            buttons: [{ id: 'steps-button', label: 'Our website', emoji: null, color: 'secondary', action: { type: 'link', url: 'https://example.com' } }],
          },
        ],
      },
    },
  ],
  leave: [{ name: 'One line', description: 'Short, for busy servers', content: { parts: [text('line', '**{user.name}** left the server.')] } }],
};

/** Messages to start from, so nobody begins with an empty message. The first is the one every server has until it's changed. */
export const examplesFor = (kind: MessageKind, defaults: WelcomeAnswer['defaults']): Example[] => [
  { name: 'Default', description: 'With their avatar beside it', content: defaults.content },
  ...EXAMPLES[kind],
];
