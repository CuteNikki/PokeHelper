import type { Content, SlotBlock, SlotContent, WelcomeBlock, WelcomeContent, WelcomeKind, WelcomeText } from 'api/types';

import { type Card, cardTexts } from 'utility/cards/card';
import type { CardWords } from 'utility/cards/presets';
import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import {
  type Block,
  type BlockOf,
  blocksOf,
  boxesOf,
  fromBoxlessContent,
  inOneBox,
  isButtonLink,
  MAX_LINK_LENGTH,
  mapBlocks,
  type MessageContent,
  type Picture,
  placePart,
  replaceBlock,
  replaceBox,
  withoutSlots,
} from 'utility/messages/content';
import type { MessageButton } from 'utility/messages/types';
import { shorten } from 'utility/text';
import { type FillMode, fillPlaceholders, isHttpsLink, type PlaceholderValues } from 'utility/welcome/placeholders';

export type { WelcomeContent };

/** A picture by its link or placeholder. */
export const pictureFrom = (id: string, url: string): Picture => ({ id, source: { url }, description: null, spoiler: false });
/** A drawn card as a picture. */
export const cardPicture = (card: Card): Picture => ({ id: 'card', source: { card }, description: null, spoiler: false });

const defaultText = (): WelcomeText => ({
  id: 'text',
  type: 'text',
  text: null,
  accessory: { type: 'picture', picture: pictureFrom('thumbnail', '{user.avatar}') },
});

/** The message while it wasn't changed: a box in the color of its kind with the default text, and the member's avatar beside it. */
export const defaultWelcomeContent = (): WelcomeContent => ({ parts: [{ id: 'box', type: 'box', color: null, spoiler: false, blocks: [defaultText()] }] });

/**
 * Content as it's stored, which the bot always writes itself, also as it was before it had boxes, with the default message for none, or
 * for anything that isn't content.
 */
export function asWelcomeContent(value: unknown): WelcomeContent {
  if (typeof value !== 'object' || value === null) return defaultWelcomeContent();
  const content = value as Partial<WelcomeContent>;
  if (Array.isArray(content.parts)) return { parts: content.parts };
  return fromBoxlessContent<WelcomeBlock>(value) ?? defaultWelcomeContent();
}

const isText = (block: WelcomeBlock): block is WelcomeText => block.type === 'text';
const isPictures = (block: WelcomeBlock): block is BlockOf<'pictures'> => block.type === 'pictures';
const linkOf = (picture: Picture | undefined) => (picture && 'url' in picture.source ? picture.source.url : null);
const cardOf = (picture: Picture | undefined) => (picture && 'card' in picture.source ? picture.source.card : null);
const isLink = (picture: Picture) => 'url' in picture.source;
const isCard = (picture: Picture) => 'card' in picture.source;
/** The placeholders' texts of a picture: its link, or a card's lines and background link. */
const pictureTemplates = (picture: Picture) => ('card' in picture.source ? cardTexts(picture.source.card) : [linkOf(picture) ?? []].flat());

/**
 * The parts /welcome-config has settings for: the first text, the picture beside it, the first picture on its own, and the first box's
 * color. A message made in the dashboard can have more, which changing these leaves as they are.
 */
export function simpleParts(content: WelcomeContent) {
  const blocks = blocksOf(content);
  const text = blocks.find(isText);
  return {
    text: text?.text ?? null,
    thumbnail: text?.accessory?.type === 'picture' ? linkOf(text.accessory.picture) : null,
    image: linkOf(blocks.find(isPictures)?.pictures.find(isLink)),
    card: cardOf(blocks.find(isPictures)?.pictures.find(isCard)),
    color: boxesOf(content)[0]?.color ?? null,
  };
}

export type SimpleParts = ReturnType<typeof simpleParts>;

/** The content with some of its simple parts changed. A part that's null is taken out, or for the text, the default one again. */
export function withSimpleParts(content: WelcomeContent, parts: Partial<SimpleParts>): WelcomeContent {
  let result = content;
  /** Where something new goes: into the first box, or the message itself when it has none. */
  const firstBoxId = () => boxesOf(result)[0]?.id ?? null;

  if (parts.color !== undefined) {
    const color = parts.color;
    const box = boxesOf(result)[0];
    if (box) result = replaceBox(result, box.id, (changed) => ({ ...changed, color }));
    // A message without a box gets one around everything, which is what has a color
    else if (color !== null) result = inOneBox(result, color);
  }

  const changeText = (change: (text: WelcomeText) => WelcomeText) => {
    const first = blocksOf(result).find(isText);
    // Without any text, like a message of only pictures, it goes to the top
    result = first
      ? replaceBlock(result, first.id, (block) => (block.type === 'text' ? change(block) : block))
      : placePart(result, change({ ...defaultText(), accessory: null }), firstBoxId(), 0);
  };
  if (parts.text !== undefined) {
    const text = parts.text;
    changeText((block) => ({ ...block, text }));
  }
  if (parts.thumbnail !== undefined) {
    const thumbnail = parts.thumbnail;
    changeText((block) => ({ ...block, accessory: thumbnail === null ? null : { type: 'picture', picture: pictureFrom('thumbnail', thumbnail) } }));
  }

  /** Put a picture in place of the first one like it in the first gallery, keeping its description, or take that one out for null. */
  const changePicture = (like: (picture: Picture) => boolean, picture: Picture | null, first: boolean) => {
    const gallery = blocksOf(result).find(isPictures);
    const current = gallery?.pictures ?? [];
    const index = current.findIndex(like);
    const pictures =
      index >= 0
        ? current.flatMap((each, at) => (at !== index ? [each] : picture ? [{ ...each, source: picture.source }] : []))
        : picture
          ? first
            ? [picture, ...current]
            : [...current, picture]
          : current;
    if (gallery) result = mapBlocks(result, (block) => (block !== gallery ? [block] : pictures.length > 0 ? [{ ...gallery, pictures }] : []));
    else if (picture) result = placePart(result, { id: 'pictures', type: 'pictures', pictures }, firstBoxId());
  };
  if (parts.image !== undefined) changePicture(isLink, parts.image === null ? null : pictureFrom('image', parts.image), true);
  // A card goes after the image, as the bigger picture of the two
  if (parts.card !== undefined) changePicture(isCard, parts.card === null ? null : cardPicture(parts.card), false);
  return result;
}

/** What a text that wasn't changed says, by its ID. */
export type DefaultText = (id: string) => string;
export const welcomeDefaultText =
  (kind: WelcomeKind, t: Translate): DefaultText =>
  () =>
    t(`welcome.defaults.${kind}`);

/** What of a button can have placeholders: its label, and its link. */
const buttonTemplates = (button: MessageButton) => [button.label ?? '', button.action.type === 'link' ? button.action.url : ''].filter(Boolean);

/** Every text with placeholders in the content: the texts, with the default ones written out, the links of pictures, and buttons. */
export function templatesOf(content: SlotContent, defaultText: DefaultText): string[] {
  return blocksOf(content).flatMap((block) => {
    if (block.type === 'pictures') return block.pictures.flatMap(pictureTemplates);
    if (block.type === 'buttons') return block.buttons.flatMap(buttonTemplates);
    if (block.type !== 'text') return [];
    const beside = block.accessory?.type === 'picture' ? pictureTemplates(block.accessory.picture) : [];
    const button = block.accessory?.type === 'button' ? buttonTemplates(block.accessory.button) : [];
    return [block.text ?? defaultText(block.id), ...beside, ...button];
  });
}

/** Content filled in for a member, with what's wrong in it, which the preview warns about. */
export interface FilledContent<C = MessageContent> {
  content: C;
  /** Placeholders that don't exist, or with a style they don't take. */
  unknown: string[];
  /** The pictures that gave none, like {server.banner} on a server without a banner, as they were written. */
  missingPictures: string[];
  /** The links of buttons that aren't links once filled in, like {server.vanity} on a server without one, as they were written. */
  brokenLinks: string[];
}

/**
 * Fill in the placeholders, leaving out what ends up empty, as Discord refuses a message with an empty text, a picture without a link, or
 * a button without a label or a link that works.
 * @param maxLength How long all texts can be together.
 */
export function fillContent(
  content: SlotContent,
  defaultText: DefaultText,
  values: PlaceholderValues,
  t: Translate,
  maxLength: number = DiscordLimits.messageTextLength,
): FilledContent<Content<Block | SlotBlock>> {
  const unknown = new Set<string>();
  const missingPictures = new Set<string>();
  const brokenLinks = new Set<string>();
  /** What's left of the length all texts of a message can have together, as names can make them longer than they were written. */
  let room = maxLength;

  const fill = (template: string, mode: FillMode = 'text') => {
    const filled = fillPlaceholders(template, values, t, mode);
    filled.unknown.forEach((placeholder) => unknown.add(placeholder));
    return filled.text.trim();
  };
  // A label is plain, as Discord shows no markdown or mentions in it
  const fillButton = (button: MessageButton): MessageButton[] => {
    const label = button.label === null ? null : shorten(fill(button.label, 'plain'), DiscordLimits.buttonLabelLength) || null;
    if (!label && !button.emoji) return [];
    if (button.action.type !== 'link') return [{ ...button, label }];
    const url = fill(button.action.url, 'link');
    if (isButtonLink(url) && url.length <= MAX_LINK_LENGTH) return [{ ...button, label, action: { ...button.action, url } }];
    brokenLinks.add(button.action.url);
    return [];
  };
  const fillPicture = (picture: Picture): Picture[] => {
    // A card is drawn later, with its own placeholders filled in then. Its unknown ones are found here, like those of the texts
    if ('card' in picture.source) {
      cardTexts(picture.source.card).forEach((text) => fill(text, 'plain'));
      return [picture];
    }
    const link = linkOf(picture);
    const url = link === null ? '' : fill(link);
    if (isHttpsLink(url)) return [{ ...picture, source: { url } }];
    if (link !== null) missingPictures.add(link);
    return [];
  };

  const filled = mapBlocks(content, (block): (Block | SlotBlock)[] => {
    if (block.type === 'pictures') {
      const pictures = block.pictures.flatMap(fillPicture);
      return pictures.length > 0 ? [{ ...block, pictures }] : [];
    }
    if (block.type === 'buttons') {
      const buttons = block.buttons.flatMap(fillButton);
      return buttons.length > 0 ? [{ ...block, buttons }] : [];
    }
    if (block.type !== 'text') return [block];

    const written = fill(block.text ?? defaultText(block.id));
    if (!written || room <= 0) return [];
    const text = shorten(written, room);
    room -= text.length;
    if (block.accessory?.type === 'button') {
      const [button] = fillButton(block.accessory.button);
      return [{ ...block, text, accessory: button ? { type: 'button', button } : null }];
    }
    if (block.accessory?.type !== 'picture') return [{ ...block, text }];
    const [picture] = fillPicture(block.accessory.picture);
    return [{ ...block, text, accessory: picture ? { type: 'picture', picture } : null }];
  });

  return { content: filled, unknown: [...unknown], missingPictures: [...missingPictures], brokenLinks: [...brokenLinks] };
}

export function fillWelcomeContent(content: WelcomeContent, kind: WelcomeKind, values: PlaceholderValues, t: Translate): FilledContent {
  const filled = fillContent(content, welcomeDefaultText(kind, t), values, t);
  return { ...filled, content: withoutSlots(filled.content) };
}

/** What a card of a kind of message says, in the server's language. */
export const cardWords = (kind: WelcomeKind, t: Translate): CardWords => ({ label: t(`welcome.card.${kind}`), member: t('welcome.card.member') });
