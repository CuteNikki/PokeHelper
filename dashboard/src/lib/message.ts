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
import type { Messages, useTranslations } from 'next-intl';

import { blocksOf, isBox } from '@/lib/discord/parts';
import { isPictureSource } from '@/lib/placeholders';

export type { Block, MessageButton, MessageContent, MessageKind, MessageSettings, Picture, ServerSettings };
export type { ButtonAction, ButtonColor, RoleMode } from 'bot/api';
export type Box = BoxOf<Block>;
export type Part = MessageContent['parts'][number];
export type BlockType = Block['type'];
/** What can be added: a block, or a box for blocks. */
export type PartType = BlockType | 'box';

export const KIND_NAMES: MessageKind[] = ['welcome', 'leave'];

/** Discord's limits: the text of a whole message, its parts, the pictures in one gallery and the buttons in one row. */
export const MAX_TEXT = 4000;
export const MAX_PARTS = 40;
export const MAX_PICTURES = 10;
export const MAX_BUTTONS = 5;
export const MAX_BUTTON_LABEL = 80;
/** The bot's limit for links. */
export const MAX_LINK = 512;
/** Discord's limit for what a picture says to screen readers. */
export const MAX_PICTURE_DESCRIPTION = 1024;

const ID_LENGTH = 8;
/** An ID for a part. Not crypto.randomUUID, which browsers only have on https. */
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(ID_LENGTH / 2)), (byte) => byte.toString(16).padStart(2, '0')).join('');

export const newPicture = (url: string, id = newId()): Picture => ({ id, source: { url }, description: null, spoiler: false });
export const newButton = (label: string): MessageButton => ({ id: newId(), label, emoji: null, color: 'secondary', action: { type: 'link', url: '' } });

/** The link or placeholder of a picture. Uploads aren't possible here yet. */
export const sourceOf = (picture: Picture) => ('url' in picture.source ? picture.source.url : '');

export const newBox = (blocks: Block[] = []): Box => ({ id: newId(), type: 'box', color: null, spoiler: false, blocks });

/** A new block of the type, whose button is called what's given. */
export function newBlock(type: BlockType, buttonLabel: string): Block {
  const id = newId();
  switch (type) {
    case 'text':
      return { id, type, text: '', accessory: null };
    case 'pictures':
      return { id, type, pictures: [newPicture('{server.banner}')] };
    case 'divider':
      return { id, type, line: true, spacing: 'small' };
    case 'buttons':
      return { id, type, buttons: [newButton(buttonLabel)] };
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

/** The editor's texts, which the examples are written in. */
export type EditorTexts = ReturnType<typeof useTranslations<'editor'>>;

/** Why a message can't be saved or posted yet, by its text in editor.problems. */
export type Problem = keyof Messages['editor']['problems'];

/** Why a message can't be saved or posted yet, or null if it can. The bot checks it again. */
export function messageProblem(content: MessageContent): Problem | null {
  // Like the bot, which leaves out what shows nothing
  const isEmpty = blocksOf(content).every((block) => {
    if (block.type === 'text') return block.text?.trim() === '';
    if (block.type === 'pictures') return block.pictures.length === 0;
    return block.type === 'buttons' && block.buttons.length === 0;
  });
  if (isEmpty) return 'empty';
  if (textsOf(content).reduce((sum, text) => sum + text.length, 0) > MAX_TEXT) return 'tooLong';
  if (countComponents(content) > MAX_PARTS) return 'tooMany';
  if (picturesOf(content).some((picture) => !isPictureSource(sourceOf(picture)))) return 'pictureLink';
  const buttons = buttonsOf(content);
  if (buttons.some((button) => !button.label?.trim() && !button.emoji)) return 'buttonLabel';
  if (buttons.some(({ action }) => action.type === 'link' && !isButtonLink(action.url))) return 'buttonLink';
  if (buttons.some(({ action }) => action.type === 'role' && !action.roleId)) return 'buttonRole';
  if (buttons.some(({ action }) => action.type === 'message' && !action.messageId)) return 'buttonMessage';
  return null;
}

/** Which message can't be saved yet and why, or null if all can. */
export function problemOf(settings: ServerSettings): { kind: MessageKind; problem: Problem } | null {
  for (const kind of KIND_NAMES) {
    const problem = messageProblem(settings[kind].content);
    if (problem) return { kind, problem };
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

/** Messages to start from, in the editor's language, so nobody begins with an empty one. The first is the one every server has until it's changed. */
export function examplesFor(kind: MessageKind, defaults: WelcomeAnswer['defaults'], t: EditorTexts): Example[] {
  const example = (name: 'default' | 'line' | 'steps', content: MessageContent): Example => ({
    name: t(`example.${name}.name`),
    description: t(`example.${name}.about`),
    content,
  });
  // Raw, as the texts have the placeholders' braces
  const line = example('line', { parts: [text('line', t.raw(kind === 'welcome' ? 'exampleText.welcomeLine' : 'exampleText.leaveLine') as string)] });
  const steps = example('steps', {
    parts: [
      box('steps-box', 0x3b4cca, [
        { id: 'steps-banner', type: 'pictures', pictures: [newPicture('{server.banner}', 'steps-picture')] },
        text('steps-title', t.raw('exampleText.stepsTitle') as string),
        { id: 'steps-divider', type: 'divider', line: true, spacing: 'small' },
        text('steps-list', t.raw('exampleText.stepsList') as string),
      ]),
      {
        id: 'steps-buttons',
        type: 'buttons',
        buttons: [
          { id: 'steps-button', label: t('exampleText.stepsButton'), emoji: null, color: 'secondary', action: { type: 'link', url: 'https://example.com' } },
        ],
      },
    ],
  });
  return [example('default', defaults.content), line, ...(kind === 'welcome' ? [steps] : [])];
}
