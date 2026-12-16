import type { Content, SlotBlock, TicketContent, WelcomeBlock, WelcomeContent, WelcomeKind, WelcomeText } from 'api/types';

import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import {
  type Block,
  type BlockOf,
  blocksOf,
  boxesOf,
  fromBoxlessContent,
  inOneBox,
  mapBlocks,
  type MessageContent,
  type Picture,
  placePart,
  replaceBlock,
  replaceBox,
  withoutSlots,
} from 'utility/messages/content';
import { shorten } from 'utility/text';
import { fillPlaceholders, isHttpsLink, type PlaceholderValues } from 'utility/welcome/placeholders';

export type { WelcomeContent };

/** A picture by its link or placeholder. */
export const pictureFrom = (id: string, url: string): Picture => ({ id, source: { url }, description: null, spoiler: false });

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
    image: linkOf(blocks.find(isPictures)?.pictures[0]),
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

  if (parts.image !== undefined) {
    const first = blocksOf(result).find(isPictures);
    const image = parts.image === null ? [] : [pictureFrom('image', parts.image)];
    const pictures = [...image, ...(first?.pictures.slice(1) ?? [])];
    if (first) result = mapBlocks(result, (block) => (block !== first ? [block] : pictures.length > 0 ? [{ ...first, pictures }] : []));
    else if (image.length > 0) result = placePart(result, { id: 'pictures', type: 'pictures', pictures: image }, firstBoxId());
  }
  return result;
}

/** What a text that wasn't changed says, by its ID. */
export type DefaultText = (id: string) => string;
export const welcomeDefaultText =
  (kind: WelcomeKind, t: Translate): DefaultText =>
  () =>
    t(`welcome.defaults.${kind}`);

/** Every text with placeholders in the content: the texts, with the default ones written out, and the links of pictures. */
export function templatesOf(content: TicketContent, defaultText: DefaultText): string[] {
  return blocksOf(content).flatMap((block) => {
    if (block.type === 'pictures') return block.pictures.flatMap((picture) => linkOf(picture) ?? []);
    if (block.type !== 'text') return [];
    const beside = block.accessory?.type === 'picture' ? linkOf(block.accessory.picture) : null;
    return [block.text ?? defaultText(block.id), ...(beside ? [beside] : [])];
  });
}

/** Content filled in for a member, with what's wrong in it, which the preview warns about. */
export interface FilledContent<C = MessageContent> {
  content: C;
  /** Placeholders that don't exist, or with a style they don't take. */
  unknown: string[];
  /** The pictures that gave none, like {server.banner} on a server without a banner, as they were written. */
  missingPictures: string[];
}

/**
 * Fill in the placeholders, leaving out what ends up empty, as Discord refuses a message with an empty text or a picture without a link.
 * @param maxLength How long all texts can be together.
 */
export function fillContent(
  content: TicketContent,
  defaultText: DefaultText,
  values: PlaceholderValues,
  t: Translate,
  maxLength: number = DiscordLimits.messageTextLength,
): FilledContent<Content<Block | SlotBlock>> {
  const unknown = new Set<string>();
  const missingPictures = new Set<string>();
  /** What's left of the length all texts of a message can have together, as names can make them longer than they were written. */
  let room = maxLength;

  const fill = (template: string) => {
    const filled = fillPlaceholders(template, values, t);
    filled.unknown.forEach((placeholder) => unknown.add(placeholder));
    return filled.text.trim();
  };
  const fillPicture = (picture: Picture): Picture[] => {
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
    if (block.type !== 'text') return [block];

    const written = fill(block.text ?? defaultText(block.id));
    if (!written || room <= 0) return [];
    const text = shorten(written, room);
    room -= text.length;
    if (block.accessory?.type !== 'picture') return [{ ...block, text }];
    const [picture] = fillPicture(block.accessory.picture);
    return [{ ...block, text, accessory: picture ? { type: 'picture', picture } : null }];
  });

  return { content: filled, unknown: [...unknown], missingPictures: [...missingPictures] };
}

export function fillWelcomeContent(content: WelcomeContent, kind: WelcomeKind, values: PlaceholderValues, t: Translate): FilledContent {
  const filled = fillContent(content, welcomeDefaultText(kind, t), values, t);
  return { ...filled, content: withoutSlots(filled.content) };
}
