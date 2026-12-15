import type { WelcomeKind } from 'database/welcome';

import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import type { Block, BlockOf, MessageContent, Picture } from 'utility/messages/content';
import { shorten } from 'utility/text';
import { fillPlaceholders, isHttpsLink, type PlaceholderValues } from 'utility/welcome/placeholders';

/** A text of a welcome message. Null is the default text, which is in the server's language. */
export type WelcomeText = Omit<BlockOf<'text'>, 'text'> & { text: string | null };
export type WelcomeBlock = WelcomeText | Exclude<Block, { type: 'text' }>;

/**
 * What a welcome or leave message is made of: the message builder's blocks, with placeholders in the texts and in place of the links of
 * pictures. Without a color it's the one of its kind.
 */
export interface WelcomeContent {
  color: number | null;
  blocks: WelcomeBlock[];
}

/** A picture by its link or placeholder. */
export const pictureFrom = (id: string, url: string): Picture => ({ id, source: { url }, description: null, spoiler: false });

const defaultText = (): WelcomeText => ({
  id: 'text',
  type: 'text',
  text: null,
  accessory: { type: 'picture', picture: pictureFrom('thumbnail', '{user.avatar}') },
});

/** The message while it wasn't changed: the default text, with the member's avatar beside it. */
export const defaultWelcomeContent = (): WelcomeContent => ({ color: null, blocks: [defaultText()] });

/** Content as it's stored, which the bot always writes itself, with the default message for none, or for anything that isn't content. */
export function asWelcomeContent(value: unknown): WelcomeContent {
  if (typeof value !== 'object' || value === null) return defaultWelcomeContent();
  const content = value as Partial<WelcomeContent>;
  if (!Array.isArray(content.blocks)) return defaultWelcomeContent();
  return { color: typeof content.color === 'number' ? content.color : null, blocks: content.blocks };
}

const isText = (block: WelcomeBlock): block is WelcomeText => block.type === 'text';
const isPictures = (block: WelcomeBlock): block is BlockOf<'pictures'> => block.type === 'pictures';
const linkOf = (picture: Picture | undefined) => (picture && 'url' in picture.source ? picture.source.url : null);

/**
 * The parts /welcome-config has settings for: the first text, the picture beside it, and the first picture on its own.
 * A message made in the dashboard can have more, which changing these leaves as they are.
 */
export function simpleParts(content: WelcomeContent) {
  const text = content.blocks.find(isText);
  return {
    text: text?.text ?? null,
    thumbnail: text?.accessory?.type === 'picture' ? linkOf(text.accessory.picture) : null,
    image: linkOf(content.blocks.find(isPictures)?.pictures[0]),
    color: content.color,
  };
}

export type SimpleParts = ReturnType<typeof simpleParts>;

/** The content with some of its simple parts changed. A part that's null is taken out, or for the text, the default one again. */
export function withSimpleParts(content: WelcomeContent, parts: Partial<SimpleParts>): WelcomeContent {
  let { color, blocks } = content;
  if (parts.color !== undefined) color = parts.color;

  const changeText = (change: (text: WelcomeText) => WelcomeText) => {
    const first = blocks.find(isText);
    // Without any text, like a message of only pictures, it goes to the top
    blocks = first ? blocks.map((block) => (block === first ? change(first) : block)) : [change({ ...defaultText(), accessory: null }), ...blocks];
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
    const first = blocks.find(isPictures);
    const image = parts.image === null ? [] : [pictureFrom('image', parts.image)];
    const pictures = [...image, ...(first?.pictures.slice(1) ?? [])];
    if (first) blocks = blocks.flatMap((block) => (block !== first ? [block] : pictures.length > 0 ? [{ ...first, pictures }] : []));
    else if (image.length > 0) blocks = [...blocks, { id: 'pictures', type: 'pictures', pictures: image }];
  }
  return { color, blocks };
}

/** Every text with placeholders in the content: the texts, with the default one written out, and the links of pictures. */
export function templatesOf(content: WelcomeContent, kind: WelcomeKind, t: Translate): string[] {
  return content.blocks.flatMap((block) => {
    if (block.type === 'pictures') return block.pictures.flatMap((picture) => linkOf(picture) ?? []);
    if (block.type !== 'text') return [];
    const beside = block.accessory?.type === 'picture' ? linkOf(block.accessory.picture) : null;
    return [block.text ?? t(`welcome.defaults.${kind}`), ...(beside ? [beside] : [])];
  });
}

/** Content filled in for a member, with what's wrong in it, which the preview warns about. */
export interface FilledWelcomeContent {
  content: MessageContent;
  /** Placeholders that don't exist, or with a style they don't take. */
  unknown: string[];
  /** The pictures that gave none, like {server.banner} on a server without a banner, as they were written. */
  missingPictures: string[];
}

/** Fill in the placeholders, leaving out what ends up empty, as Discord refuses a message with an empty text or a picture without a link. */
export function fillWelcomeContent(content: WelcomeContent, kind: WelcomeKind, values: PlaceholderValues, t: Translate): FilledWelcomeContent {
  const unknown = new Set<string>();
  const missingPictures = new Set<string>();
  /** What's left of the length all texts of a message can have together, as names can make them longer than they were written. */
  let room: number = DiscordLimits.messageTextLength;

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

  const blocks = content.blocks.flatMap((block): Block[] => {
    if (block.type === 'pictures') {
      const pictures = block.pictures.flatMap(fillPicture);
      return pictures.length > 0 ? [{ ...block, pictures }] : [];
    }
    if (block.type !== 'text') return [block];

    const written = fill(block.text ?? t(`welcome.defaults.${kind}`));
    if (!written || room <= 0) return [];
    const text = shorten(written, room);
    room -= text.length;
    if (block.accessory?.type !== 'picture') return [{ ...block, text }];
    const [picture] = fillPicture(block.accessory.picture);
    return [{ ...block, text, accessory: picture ? { type: 'picture', picture } : null }];
  });

  return { content: { color: content.color, blocks }, unknown: [...unknown], missingPictures: [...missingPictures] };
}
