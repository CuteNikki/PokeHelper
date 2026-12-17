import { extname } from 'node:path';

import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  type StringSelectMenuBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';
import { customEmojiName, isLockedEmoji } from 'utility/emoji';
import { type Block, type ButtonColor, type Content, isBox, type MessageButton, type Picture, type SlotBlock, type SlotName } from 'utility/messages/content';
import type { ResponsePayload } from 'utility/response';

/** Custom IDs of the buttons on custom messages: `cmsg:<message>:<button>`, with `:d` after it on a preview of the draft. */
export const CUSTOM_BUTTON_PREFIX = 'cmsg:';
const DRAFT_MARK = 'd';

/** An uploaded picture, loaded to be attached. */
export interface LoadedFile {
  id: string;
  name: string;
  data: Uint8Array;
}

const BUTTON_STYLES: Record<ButtonColor, ButtonStyle> = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger,
};

/** The name an uploaded picture is attached as: its ID, which is unique within the message, with the type it was uploaded as. */
export const attachmentName = (file: Pick<LoadedFile, 'id' | 'name'>) => `${file.id}${extname(file.name).toLowerCase()}`;

export const customButtonId = (messageId: string, buttonId: string, draft: boolean) =>
  `${CUSTOM_BUTTON_PREFIX}${messageId}:${buttonId}${draft ? `:${DRAFT_MARK}` : ''}`;

/** The message and button of a custom message's button, and whether it was on a preview of the draft. */
export function parseCustomButtonId(customId: string): { messageId: string; buttonId: string; draft: boolean } | null {
  if (!customId.startsWith(CUSTOM_BUTTON_PREFIX)) return null;
  const [messageId, buttonId, mark] = customId.slice(CUSTOM_BUTTON_PREFIX.length).split(':');
  return messageId && buttonId ? { messageId, buttonId, draft: mark === DRAFT_MARK } : null;
}

/** Where a picture is shown from, or null for an upload that's gone, or a card, which is drawn and given as an upload before it's built. */
function pictureUrl(picture: Picture, files: Map<string, LoadedFile>): string | null {
  if ('url' in picture.source) return picture.source.url;
  if ('card' in picture.source) return null;
  const file = files.get(picture.source.upload);
  return file ? `attachment://${attachmentName(file)}` : null;
}

function buildButton(messageId: string, button: MessageButton, draft: boolean): ButtonBuilder {
  const builder = new ButtonBuilder();
  // A locked emoji is left out, as Discord refuses it, and a button of only that has its name instead
  const emoji = button.emoji && !isLockedEmoji(button.emoji) ? button.emoji : null;
  const label = button.label || (button.emoji && !emoji ? customEmojiName(button.emoji) : null);
  if (label) builder.setLabel(label.slice(0, DiscordLimits.buttonLabelLength));
  if (emoji) builder.setEmoji(emoji);
  if (button.action.type === 'link') return builder.setStyle(ButtonStyle.Link).setURL(button.action.url);
  return builder.setStyle(BUTTON_STYLES[button.color]).setCustomId(customButtonId(messageId, button.id, draft));
}

type BlockComponent =
  TextDisplayBuilder | SectionBuilder | MediaGalleryBuilder | SeparatorBuilder | ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<StringSelectMenuBuilder>;

/** What each of the bot's own parts in a message is, which is nothing for the ones that aren't given. */
export type SlotComponents = Partial<Record<SlotName, BlockComponent[]>>;

/**
 * Build a custom message from its parts: a box as a container, a block on its own as what it is. Its buttons carry the message's ID, so
 * they find what they do. A picture whose upload is gone is left out, and so is what ends up showing nothing. Nobody is pinged: posting
 * it decides that.
 * @param draft Whether it's a preview of the draft, whose buttons do what the draft says rather than the posted version.
 * @param slots The bot's own parts, for messages that have some.
 */
export function buildCustomMessage(
  messageId: string,
  content: Content<Block | SlotBlock>,
  files: Map<string, LoadedFile>,
  draft = false,
  slots: SlotComponents = {},
): ResponsePayload {
  const used = new Map<string, LoadedFile>();
  const urlOf = (picture: Picture) => {
    const url = pictureUrl(picture, files);
    if (url && 'upload' in picture.source) used.set(picture.source.upload, files.get(picture.source.upload)!);
    return url;
  };

  const component = (block: Block): BlockComponent | null => {
    switch (block.type) {
      case 'text': {
        const text = new TextDisplayBuilder().setContent(block.text);
        const accessory = block.accessory;
        const url = accessory?.type === 'picture' ? urlOf(accessory.picture) : null;
        if (accessory?.type === 'picture' && url) {
          const thumbnail = new ThumbnailBuilder().setURL(url).setSpoiler(accessory.picture.spoiler);
          if (accessory.picture.description) thumbnail.setDescription(accessory.picture.description);
          return new SectionBuilder().addTextDisplayComponents(text).setThumbnailAccessory(thumbnail);
        }
        if (accessory?.type === 'button') {
          return new SectionBuilder().addTextDisplayComponents(text).setButtonAccessory(buildButton(messageId, accessory.button, draft));
        }
        return text;
      }
      case 'pictures': {
        const items = block.pictures.flatMap((picture) => {
          const url = urlOf(picture);
          if (!url) return [];
          const item = new MediaGalleryItemBuilder().setURL(url).setSpoiler(picture.spoiler);
          return [picture.description ? item.setDescription(picture.description) : item];
        });
        return items.length > 0 ? new MediaGalleryBuilder().addItems(items) : null;
      }
      case 'divider':
        return new SeparatorBuilder().setDivider(block.line).setSpacing(block.spacing === 'large' ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);
      case 'buttons':
        if (block.buttons.length === 0) return null;
        return new ActionRowBuilder<ButtonBuilder>().addComponents(block.buttons.map((button) => buildButton(messageId, button, draft)));
    }
  };
  const components = (blocks: (Block | SlotBlock)[]) =>
    blocks.flatMap((block) => (block.type === 'slot' ? (slots[block.slot] ?? []) : (component(block) ?? [])));

  const top = content.parts.flatMap((part): (BlockComponent | ContainerBuilder)[] => {
    if (!isBox(part)) return components([part]);
    const inside = components(part.blocks);
    // Discord refuses an empty container
    if (inside.length === 0) return [];
    const container = new ContainerBuilder({ components: inside.map((child) => child.toJSON()) }).setSpoiler(part.spoiler);
    return [part.color === null ? container : container.setAccentColor(part.color)];
  });

  return {
    components: top,
    flags: [MessageFlags.IsComponentsV2],
    allowedMentions: { parse: [] },
    files: [...used.values()].map((file) => new AttachmentBuilder(Buffer.from(file.data), { name: attachmentName(file) })),
  };
}
