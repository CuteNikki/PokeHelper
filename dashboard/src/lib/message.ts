import type {
  Box as BoxOf,
  CardPresetAnswer,
  MessageButton,
  Picture,
  PictureSource,
  SlotBlock,
  ServerEmoji,
  SlotName,
  SlotContent as MessageContent,
  WelcomeAnswer,
  WelcomeBlock,
  WelcomeKind as MessageKind,
  WelcomeMessageInput as MessageSettings,
  WelcomeMessages as ServerSettings,
} from 'bot/api';
import type { Card } from 'bot/cards';
import type { Messages, useTranslations } from 'next-intl';

import { blocksOf, boxesOf, isBox, mapBlocks, SLOT_COMPONENTS } from '@/lib/discord/parts';
import { fillPlaceholders, isButtonLink, isHttpsLink, isLinkTemplate, type MessageData, pictureSource, pictureUrl } from '@/lib/placeholders';

/** A block of a message. Only those around tickets and role menus have slots, so the pages of others take them out again when they save what the editor made. */
export type Block = WelcomeBlock | SlotBlock;
export type { MessageButton, MessageContent, MessageKind, MessageSettings, Picture, ServerSettings };
export type { ButtonAction, ButtonColor, RoleMode } from 'bot/api';
export type Box = BoxOf<Block>;
export type Part = MessageContent['parts'][number];
/** What a block can be added as, which a slot can't be. */
export type BlockType = WelcomeBlock['type'];
/** What a text that wasn't changed says, by its ID, or null if each is written. */
export type DefaultText = (id: string) => string | null;
/** The bot's own parts of a message, by their names: how Discord shows them, and what's said about them in the list. */
export type SlotViews = Partial<Record<SlotName, { view: React.ReactNode; summary: string }>>;
/** A text of the bot as a field can show it: its own emoji by name, like the server's, and others that it doesn't know left out. */
export const withEmojiNames = (text: string, botEmojis: ServerEmoji[]) =>
  text.replaceAll(/<a?:\w+:(\d+)>(\s*)/g, (_whole, id: string, space: string) => {
    const emoji = botEmojis.find((entry) => entry.id === id);
    return emoji ? `:${emoji.name}:${space}` : '';
  });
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

export const newPicture = (source: PictureSource, id = newId()): Picture => ({ id, source, description: null, spoiler: false });
export const newButton = (label: string): MessageButton => ({ id: newId(), label, emoji: null, color: 'secondary', action: { type: 'link', url: '' } });

/** What a new picture is: the placeholder that fits where it is, or none yet. Messages without placeholders are the ones that take uploads. */
export function firstSource({ placeholders, uploads }: MessageData, placeholder = ''): PictureSource {
  if (uploads) return { upload: '' };
  return { url: placeholder in placeholders ? `{${placeholder}}` : '' };
}

/** Where a picture is loaded from, or null while it's none, or for a card, which is drawn by the bot instead. */
export function urlOf({ source }: Picture, data: MessageData) {
  if ('url' in source) return pictureUrl(source.url, data);
  if ('card' in source) return null;
  return source.upload ? (data.uploads?.urlOf(source.upload) ?? null) : null;
}

export const newBox = (blocks: Block[] = []): Box => ({ id: newId(), type: 'box', color: null, spoiler: false, blocks });

/** A new block of the type, whose button is called what's given. */
export function newBlock(type: BlockType, data: MessageData, buttonLabel: string): Block {
  const id = newId();
  switch (type) {
    case 'text':
      return { id, type, text: '', accessory: null };
    case 'pictures':
      return { id, type, pictures: [newPicture(firstSource(data, 'server.banner'))] };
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

/** The IDs of the uploaded pictures in the content, each once. */
export const uploadsOf = (content: MessageContent) => [
  ...new Set(picturesOf(content).flatMap(({ source }) => ('upload' in source && source.upload ? [source.upload] : []))),
];

/** Change what one picture is, wherever it is in the content. It stays as it is if the picture is gone. */
export function setPictureSource(content: MessageContent, id: string, source: PictureSource): MessageContent {
  const changed = (picture: Picture) => (picture.id === id ? { ...picture, source } : picture);
  return mapBlocks(content, (block): Block[] => {
    if (block.type === 'pictures') return [{ ...block, pictures: block.pictures.map(changed) }];
    if (block.type === 'text' && block.accessory?.type === 'picture')
      return [{ ...block, accessory: { ...block.accessory, picture: changed(block.accessory.picture) } }];
    return [block];
  });
}

const buttonsOf = (content: MessageContent) =>
  blocksOf(content).flatMap((block) => {
    if (block.type === 'buttons') return block.buttons;
    return block.type === 'text' && block.accessory?.type === 'button' ? [block.accessory.button] : [];
  });

/** What of the buttons can have placeholders, which are plain there: their labels, and their links. */
export const buttonTemplatesOf = (content: MessageContent) =>
  buttonsOf(content)
    .flatMap((button) => [button.label ?? '', button.action.type === 'link' ? button.action.url : ''])
    .filter(Boolean);

/** The links of buttons, as they were written. */
export const buttonLinksOf = (content: MessageContent) => buttonsOf(content).flatMap(({ action }) => (action.type === 'link' ? [action.url] : []));

/** A button's link once its placeholders are filled in, or null when it isn't one then, which the bot leaves the button out for. */
export function filledLink(url: string, data: MessageData) {
  const link = fillPlaceholders(url, data, 'link').trim();
  return isButtonLink(link) ? link : null;
}

/** Every text that was written, which can have placeholders. */
export const textsOf = (content: MessageContent) => blocksOf(content).flatMap((block) => (block.type === 'text' && block.text !== null ? [block.text] : []));

/** How many of Discord's parts a block takes: a text beside something is three, and a row counts with its buttons. */
function componentsOf(block: Block) {
  if (block.type === 'slot') return SLOT_COMPONENTS[block.slot];
  if (block.type === 'text') return block.accessory ? 3 : 1;
  return block.type === 'buttons' ? 1 + block.buttons.length : 1;
}

/** How many of Discord's parts the message takes: a box is one too, unless it's empty, as it's left out then. */
export const countComponents = (content: MessageContent) =>
  content.parts.reduce((sum, part) => {
    if (!isBox(part)) return sum + componentsOf(part);
    return part.blocks.length === 0 ? sum : sum + 1 + part.blocks.reduce((inside, block) => inside + componentsOf(block), 0);
  }, 0);

/** The editor's texts, which the examples are written in. */
export type EditorTexts = ReturnType<typeof useTranslations<'editor'>>;

/** Why a message can't be saved or posted yet, by its text in editor.problems. */
export type Problem = keyof Messages['editor']['problems'];

/** Whether the message shows anything. Like the bot, which leaves out what doesn't. */
export const isEmpty = (content: MessageContent) =>
  blocksOf(content).every((block) => {
    if (block.type === 'text') return block.text?.trim() === '';
    if (block.type === 'pictures') return block.pictures.length === 0;
    return block.type === 'buttons' && block.buttons.length === 0;
  });

/** Why something of a message isn't right yet, or null if all is, which it also is with nothing in it. The bot checks it again. */
export function partsProblem(content: MessageContent, takesPlaceholders: boolean, maxText = MAX_TEXT): Problem | null {
  if (textsOf(content).reduce((sum, text) => sum + text.length, 0) > maxText) return 'tooLong';
  if (countComponents(content) > MAX_PARTS) return 'tooMany';
  const sources = picturesOf(content).map((picture) => picture.source);
  if (sources.some((source) => 'upload' in source && !source.upload)) return 'pictureFile';
  if (sources.some((source) => 'url' in source && !isHttpsLink(source.url.trim()) && !(takesPlaceholders && pictureSource(source.url)))) return 'pictureLink';
  const buttons = buttonsOf(content);
  if (buttons.some((button) => !button.label?.trim() && !button.emoji)) return 'buttonLabel';
  const isLink = takesPlaceholders ? isLinkTemplate : isButtonLink;
  if (buttons.some(({ action }) => action.type === 'link' && !isLink(action.url.trim()))) return 'buttonLink';
  if (buttons.some(({ action }) => action.type === 'role' && !action.roleId)) return 'buttonRole';
  if (buttons.some(({ action }) => action.type === 'message' && !action.messageId)) return 'buttonMessage';
  return null;
}

/** Why a welcome or leave message can't be saved or posted yet, or null if it can. */
export const messageProblem = (content: MessageContent): Problem | null => (isEmpty(content) ? 'empty' : partsProblem(content, true));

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

/** Messages of the bot's own to start from: the default one, and the same with one of its slots under the box, if there's one that can be, or without a box. */
export function slotExamples(content: MessageContent, slot: SlotName | null, t: EditorTexts): Example[] {
  const example = (name: 'default' | 'below' | 'plain', made: MessageContent): Example => ({
    name: t(`slotExample.${name}.name`),
    description: t(`slotExample.${name}.about`),
    content: made,
  });
  const [box] = boxesOf(content);
  const isOwn = (block: Block) => block.type === 'slot' && block.slot === slot;
  return [
    example('default', content),
    ...(slot ? [example('below', { parts: [{ ...box, blocks: box.blocks.filter((block) => !isOwn(block)) }, ...box.blocks.filter(isOwn)] })] : []),
    example('plain', { parts: blocksOf(content) }),
  ];
}

/** The parts of examples, with IDs of their own. */
export const textBlock = (id: string, value: string): Block => ({ id, type: 'text', text: value, accessory: null });
export const boxOf = (id: string, color: number | null, blocks: Block[]): Box => ({ id, type: 'box', color, spoiler: false, blocks });
export const withPicture = (id: string, text: string, url: string): Block => ({
  id,
  type: 'text',
  text,
  accessory: { type: 'picture', picture: { id: `${id}-picture`, source: { url }, description: null, spoiler: false } },
});
export const dividerBlock = (id: string, line = true): Block => ({ id, type: 'divider', line, spacing: 'small' });
export const slotBlock = (slot: SlotName): Block => ({ id: slot, type: 'slot', slot });
export const picturesBlock = (id: string, url: string): Block => ({ id, type: 'pictures', pictures: [newPicture({ url }, `${id}-picture`)] });
/** A drawn card in one of the looks, as a picture of its own. */
const cardBlock = (id: string, preset: CardPresetAnswer, change: (card: Card) => void = () => {}): Block => {
  const card = structuredClone(preset.card);
  change(card);
  return { id, type: 'pictures', pictures: [newPicture({ card }, `${id}-picture`)] };
};

/** Frosted, softened: rounder corners, a lighter badge and no shadows behind the text. */
function softFrosted(card: Card) {
  card.panel.radius = 44;
  card.avatar.radius = 32;
  const [badge, name, username] = card.lines;
  if (badge) Object.assign(badge, { opacity: 100, badgeOpacity: 70 });
  if (username) username.color = '#17151e';
  for (const line of [badge, name, username]) if (line) line.shadow = false;
}
/** A row of buttons that link somewhere, to be changed to the server's own links. */
export const linkButtons = (id: string, labels: string[]): Block => ({
  id,
  type: 'buttons',
  buttons: labels.map((label, index) => ({
    id: `${id}-${index}`,
    label,
    emoji: null,
    color: 'secondary',
    action: { type: 'link', url: 'https://example.com' },
  })),
});

/** The colors of the examples' boxes, Discord's own and the bot's blue. */
export const EXAMPLE_COLORS = {
  blue: 0x3b4cca,
  blurple: 0x5865f2,
  green: 0x57f287,
  yellow: 0xfee75c,
  pink: 0xeb459e,
  red: 0xed4245,
  purple: 0x9b59b6,
  orange: 0xe67e22,
  gray: 0x80848e,
} as const;

/**
 * Messages to start from, in the editor's language, so nobody begins with an empty one. The first is the one every server has until it's
 * changed. With the card looks, some have a drawn card.
 */
export function examplesFor(kind: MessageKind, defaults: WelcomeAnswer['defaults'], t: EditorTexts, looks: CardPresetAnswer[] = []): Example[] {
  const look = (id: string) => looks.find((preset) => preset.id === id);
  const example = (name: keyof Messages['editor']['example'], parts: MessageContent['parts']): Example => ({
    name: t(`example.${name}.name`),
    description: t(`example.${name}.about`),
    content: { parts },
  });
  // Raw, as the texts have the placeholders' braces
  const text = (key: keyof Messages['editor']['exampleText']) => t.raw(`exampleText.${key}`) as string;
  const first = { ...example('default', defaults.content.parts), content: defaults.content };
  if (kind === 'leave') {
    return [
      first,
      example('line', [textBlock('line', text('leaveLine'))]),
      example('quiet', [textBlock('quiet', text('leaveQuiet'))]),
      example('goodbye', [
        boxOf('goodbye-box', EXAMPLE_COLORS.gray, [
          withPicture('goodbye-text', text('leaveGoodbye'), '{user.avatar}'),
          dividerBlock('goodbye-divider'),
          textBlock('goodbye-footer', text('leaveGoodbyeFooter')),
        ]),
      ]),
      example('sendOff', [textBlock('send-off', text('leaveSendOff'))]),
      example('stats', [
        boxOf('stats-box', EXAMPLE_COLORS.red, [textBlock('stats-title', text('leaveStatsTitle')), textBlock('stats-list', text('leaveStatsList'))]),
      ]),
      ...withLook(look('frosted'), (preset) =>
        example('drawnGoodbye', [
          boxOf('drawn-goodbye-box', EXAMPLE_COLORS.gray, [
            textBlock('drawn-goodbye-text', text('leaveSendOff')),
            cardBlock('drawn-goodbye-card', preset, softFrosted),
          ]),
        ]),
      ),
    ];
  }
  return [
    first,
    example('line', [textBlock('line', text('welcomeLine'))]),
    example('quiet', [textBlock('quiet', text('welcomeQuiet'))]),
    example('trainerCard', [
      boxOf('card-box', EXAMPLE_COLORS.blurple, [
        withPicture('card-text', text('welcomeCard'), '{user.avatar}'),
        dividerBlock('card-divider'),
        textBlock('card-footer', text('welcomeCardFooter')),
      ]),
    ]),
    example('milestone', [boxOf('milestone-box', EXAMPLE_COLORS.yellow, [withPicture('milestone-text', text('welcomeMilestone'), '{server.icon}')])]),
    example('steps', [
      boxOf('steps-box', EXAMPLE_COLORS.blue, [
        picturesBlock('steps-banner', '{server.banner}'),
        textBlock('steps-title', text('stepsTitle')),
        dividerBlock('steps-divider'),
        textBlock('steps-list', text('stepsList')),
      ]),
      linkButtons('steps-buttons', [t('exampleText.stepsButton')]),
    ]),
    example('spotlight', [
      picturesBlock('spotlight-picture', '{user.avatar}'),
      textBlock('spotlight-text', text('welcomeSpotlight')),
      linkButtons('spotlight-buttons', [t('exampleText.welcomeSpotlightRules'), t('exampleText.welcomeSpotlightRoles')]),
    ]),
    ...withLook(look('frosted'), (preset) => example('drawnCard', [textBlock('drawn-text', '{user}'), cardBlock('drawn-card', preset, softFrosted)])),
    ...withLook(look('sunset'), (preset) =>
      example('drawnSteps', [
        boxOf('drawn-steps-box', EXAMPLE_COLORS.orange, [cardBlock('drawn-steps-card', preset), textBlock('drawn-steps-list', text('stepsList'))]),
        linkButtons('drawn-steps-buttons', [t('exampleText.welcomeSpotlightRules'), t('exampleText.welcomeSpotlightRoles')]),
      ]),
    ),
  ];
}

/** An example with a card in a look, or none when the look isn't there, like where cards can't be drawn. */
const withLook = (preset: CardPresetAnswer | undefined, make: (preset: CardPresetAnswer) => Example): Example[] => (preset ? [make(preset)] : []);
