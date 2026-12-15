import {
  ButtonStyle,
  ComponentType,
  SeparatorSpacingSize,
  formatEmoji,
  type APIButtonComponent,
  type APIComponentInContainer,
  type APIEmbed,
  type APIMessageTopLevelComponent,
} from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';
import { parseEmoji, type CustomEmoji } from 'utility/emoji';
import {
  blocksOf,
  isBox,
  isButtonLink,
  MAX_GALLERY_PICTURES,
  MAX_LINK_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PICTURE_DESCRIPTION_LENGTH,
  newId,
  PICTURE_TYPES,
  type Block,
  type Box,
  type MessageButton,
  type MessageContent,
  type Part,
  type Picture,
} from 'utility/messages/content';
import { shorten } from 'utility/text';
import { isHttpsLink } from 'utility/welcome/placeholders';

/**
 * What a copy of a message can't have: buttons and selects only the bot that posted them can answer, files that aren't pictures, pictures
 * that couldn't be kept, the small icons beside an embed's author and footer, the spoiler over a whole box, and stickers or polls.
 */
export const COPY_LOSSES = ['controls', 'files', 'pictures', 'icons', 'extras'] as const;
export type CopyLoss = (typeof COPY_LOSSES)[number];

/** A picture or other file of a message, as Discord gives it. */
export interface SourceMedia {
  url: string;
  proxy_url?: string;
  content_type?: string | null;
}

/** The parts of any message that a custom message can be made from. */
export interface MessageSource {
  content: string;
  attachments: (SourceMedia & { description: string | null; spoiler: boolean })[];
  embeds: APIEmbed[];
  components: APIMessageTopLevelComponent[];
  /** Whether a bot or webhook posted it. The embeds of anyone else are only previews of links, which are still in the text. */
  fromBot: boolean;
  /** Whether it has stickers or a poll. */
  hasExtras: boolean;
}

export interface Conversion {
  content: MessageContent;
  lost: Set<CopyLoss>;
}

const DISCORD_FILE_HOSTS = /^(?:cdn\.discordapp\.com|[\w-]+\.discordapp\.net)$/;
/** What's typed to leave a field's name empty, as Discord wants one. */
const BLANK = /^[\s\u200b]*$/;
const MILLISECONDS = 1000;

/** Whether a link is to a file on Discord itself. Those stop working after a while, so the bot keeps a copy of the file. */
export const isDiscordFile = (url: string) => isHttpsLink(url) && DISCORD_FILE_HOSTS.test(new URL(url).hostname);

/**
 * Where a copied picture comes from: its own link if the builder takes it, otherwise Discord's copy of it. Null if there's neither, so
 * nothing but Discord is ever asked for a file.
 */
function pictureUrl(media: SourceMedia): string | null {
  if (isHttpsLink(media.url) && (isDiscordFile(media.url) || media.url.length <= MAX_LINK_LENGTH)) return media.url;
  return media.proxy_url && isDiscordFile(media.proxy_url) ? media.proxy_url : null;
}

/** A link without what comes after the path, as Discord signs the same file's link differently each time. */
const filePath = (url: string) => url.split('?')[0]!;

/** Cut a text that's longer than one text can be, at the end of a line if there is one, so nothing of it is lost. */
export function splitText(text: string, max: number = DiscordLimits.messageTextLength): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const lineEnd = rest.lastIndexOf('\n', max);
    const end = lineEnd > 0 ? lineEnd : max;
    parts.push(rest.slice(0, end));
    rest = rest.slice(lineEnd > 0 ? end + 1 : end);
  }
  return [...parts, rest].filter((part) => !BLANK.test(part));
}

/**
 * Make the parts of a custom message from any message, in the order Discord shows them: text, pictures and link buttons become blocks, and
 * each embed or container a box of them with its color. What can't be copied is left out and named. The result can be longer than a
 * message can be, as embeds hold more text.
 * @param emojis The server's emojis, as the bot may not be able to put those of other servers on a button.
 */
export function convertMessage(source: MessageSource, emojis: Iterable<CustomEmoji>): Conversion {
  const parts: Part[] = [];
  /** The box blocks go into while an embed or container is copied, or null for the message itself. */
  let box: Box | null = null;
  const lost = new Set<CopyLoss>();
  const serverEmojis = [...emojis];
  const push = (block: Block) => (box ? box.blocks : parts).push(block);
  /** Copy an embed or container into a box of its own, which is only kept when something ended up in it. */
  const inBox = (color: number | null, spoiler: boolean, copy: () => void) => {
    box = { id: newId(), type: 'box', color, spoiler, blocks: [] };
    const filled = box;
    copy();
    box = null;
    if (filled.blocks.length > 0) parts.push(filled);
  };

  const toPicture = (media: SourceMedia, description?: string | null, spoiler = false): Picture | null => {
    if (media.content_type && !PICTURE_TYPES.includes(media.content_type.split(';')[0]!)) {
      lost.add('files');
      return null;
    }
    const url = pictureUrl(media);
    if (!url) {
      lost.add('pictures');
      return null;
    }
    return { id: newId(), source: { url }, description: description?.slice(0, MAX_PICTURE_DESCRIPTION_LENGTH) || null, spoiler };
  };

  const toButton = (button: APIButtonComponent): MessageButton | null => {
    if (button.style !== ButtonStyle.Link || !isButtonLink(button.url) || button.url.length > MAX_LINK_LENGTH) {
      lost.add('controls');
      return null;
    }
    const { id, name, animated } = button.emoji ?? {};
    const written = id ? formatEmoji({ id, name: name ?? undefined, animated }) : name;
    const emoji = written ? parseEmoji(written, serverEmojis) : null;
    // One with only an emoji from another server still needs something on it
    const label = button.label || (emoji ? null : new URL(button.url).hostname.slice(0, DiscordLimits.buttonLabelLength) || button.url);
    return { id: newId(), label, emoji, color: 'secondary', action: { type: 'link', url: button.url } };
  };

  const addText = (text: string, accessory: Extract<Block, { type: 'text' }>['accessory'] = null) => {
    const texts = splitText(text);
    texts.forEach((part, index) => push({ id: newId(), type: 'text', text: part, accessory: index === 0 ? accessory : null }));
    return texts.length > 0;
  };
  const addPictures = (pictures: (Picture | null)[]) => {
    const kept = pictures.filter((picture) => picture !== null);
    for (let start = 0; start < kept.length; start += MAX_GALLERY_PICTURES) {
      push({ id: newId(), type: 'pictures', pictures: kept.slice(start, start + MAX_GALLERY_PICTURES) });
    }
  };

  const addEmbed = (embed: APIEmbed, previous: APIEmbed | undefined) => {
    const image = embed.image ? toPicture(embed.image) : null;
    // Embeds with the same link and only a picture each are shown as one with several pictures
    const lastPart = parts.at(-1);
    const last = lastPart && isBox(lastPart) ? lastPart.blocks.at(-1) : undefined;
    const isMorePictures = embed.url && embed.url === previous?.url && !embed.title && !embed.description && !embed.fields?.length;
    if (isMorePictures && image && last?.type === 'pictures' && last.pictures.length < MAX_GALLERY_PICTURES) {
      last.pictures.push(image);
      return;
    }
    inBox(embed.color ?? null, false, () => addEmbedParts(embed, image));
  };

  const addEmbedParts = (embed: APIEmbed, image: Picture | null) => {
    if (embed.author?.icon_url || embed.footer?.icon_url) lost.add('icons');

    const linked = (text: string, url?: string) => (url ? `[${text}](${url})` : text);
    const intro = [
      embed.author?.name && `-# ${linked(embed.author.name, embed.author.url)}`,
      embed.title && `### ${linked(embed.title, embed.url)}`,
      embed.description,
    ];
    const fields = (embed.fields ?? []).map((field) =>
      [BLANK.test(field.name) ? null : `**${field.name}**`, BLANK.test(field.value) ? null : field.value].filter(Boolean).join('\n'),
    );
    const texts = [intro.filter(Boolean).join('\n'), fields.filter(Boolean).join('\n\n')].filter((text) => !BLANK.test(text));
    const thumbnail = embed.thumbnail ? toPicture(embed.thumbnail) : null;
    texts.forEach((text, index) => addText(text, index === 0 && thumbnail ? { type: 'picture', picture: thumbnail } : null));
    addPictures([texts.length === 0 ? thumbnail : null, image]);

    const time = embed.timestamp ? `<t:${Math.floor(Date.parse(embed.timestamp) / MILLISECONDS)}:f>` : null;
    const footer = [embed.footer?.text, time].filter(Boolean).join(' • ');
    if (footer) addText(footer.replace(/^(?=.)/gm, '-# '));
    if (embed.video) lost.add('files');
  };

  const addComponent = (component: APIMessageTopLevelComponent | APIComponentInContainer) => {
    switch (component.type) {
      case ComponentType.Container:
        inBox(component.accent_color ?? null, component.spoiler ?? false, () => component.components.forEach((child) => addComponent(child)));
        break;
      case ComponentType.TextDisplay:
        addText(component.content);
        break;
      case ComponentType.Section: {
        const { accessory } = component;
        const text = component.components.map((display) => display.content).join('\n');
        if (accessory.type === ComponentType.Thumbnail) {
          const picture = toPicture(accessory.media, accessory.description, accessory.spoiler);
          addText(text, picture && { type: 'picture', picture });
        } else if (accessory.type === ComponentType.Button) {
          const button = toButton(accessory);
          addText(text, button && { type: 'button', button });
        } else {
          lost.add('controls');
          addText(text);
        }
        break;
      }
      case ComponentType.Separator:
        push({
          id: newId(),
          type: 'divider',
          line: component.divider ?? true,
          spacing: component.spacing === SeparatorSpacingSize.Large ? 'large' : 'small',
        });
        break;
      case ComponentType.MediaGallery:
        addPictures(component.items.map((item) => toPicture(item.media, item.description, item.spoiler)));
        break;
      case ComponentType.ActionRow: {
        const buttons = component.components.flatMap((item) => {
          if (item.type === ComponentType.Button) return toButton(item) ?? [];
          lost.add('controls');
          return [];
        });
        if (buttons.length > 0) push({ id: newId(), type: 'buttons', buttons });
        break;
      }
      case ComponentType.File:
        lost.add('files');
        break;
    }
  };

  addText(source.content);
  // A picture shown in an embed isn't shown as an attachment as well
  const embedded = new Set(source.embeds.flatMap((embed) => [embed.image, embed.thumbnail].flatMap((media) => (media ? [filePath(media.url)] : []))));
  const attachments = source.attachments.filter((file) => !embedded.has(filePath(file.url)));
  addPictures(attachments.map((file) => toPicture(file, file.description, file.spoiler)));
  if (source.fromBot) {
    const embeds = source.embeds.filter((embed) => !embed.type || String(embed.type) === 'rich');
    embeds.forEach((embed, index) => addEmbed(embed, embeds[index - 1]));
  }
  source.components.forEach((component) => addComponent(component));
  if (source.hasExtras) lost.add('extras');

  // Dividers alone aren't worth a copy, like around buttons that were left out
  const content: MessageContent = { parts };
  return { content: blocksOf(content).some((block) => block.type !== 'divider') ? content : { parts: [] }, lost };
}

/** A name for a copy in the list of messages: its first heading, or else its first line, without formatting, links and mentions. Empty if it has no text. */
export function suggestName(content: MessageContent): string {
  const lines = blocksOf(content).flatMap((block) => (block.type === 'text' ? block.text.split('\n') : []));
  const plain = (line = '') =>
    line
      .replace(/^#{1,3}\s+/, '')
      .replace(/\[(.+?)\]\(\S+\)/g, '$1')
      .replace(/<[^>\s]+>|@everyone|@here|[*~`|]|__/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const isHeading = (line: string) => /^#{1,3}\s/.test(line) && plain(line) !== '';
  const name = plain(lines.find(isHeading) ?? lines.find((line) => !line.startsWith('-# ') && plain(line) !== ''));
  return shorten(name, MAX_NAME_LENGTH);
}
