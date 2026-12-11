import { extname } from 'node:path';

import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';
import type { ButtonColor, MessageButton, MessageContent, Picture } from 'utility/messages/content';
import { quietMessageOf, type ResponsePayload } from 'utility/response';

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

/** Where a picture is shown from, or null for an upload that's gone. */
function pictureUrl(picture: Picture, files: Map<string, LoadedFile>): string | null {
  if ('url' in picture.source) return picture.source.url;
  const file = files.get(picture.source.upload);
  return file ? `attachment://${attachmentName(file)}` : null;
}

function buildButton(messageId: string, button: MessageButton, draft: boolean): ButtonBuilder {
  const builder = new ButtonBuilder();
  if (button.label) builder.setLabel(button.label.slice(0, DiscordLimits.buttonLabelLength));
  if (button.emoji) builder.setEmoji(button.emoji);
  if (button.action.type === 'link') return builder.setStyle(ButtonStyle.Link).setURL(button.action.url);
  return builder.setStyle(BUTTON_STYLES[button.color]).setCustomId(customButtonId(messageId, button.id, draft));
}

/**
 * Build a custom message from its blocks. Its buttons carry the message's ID, so they find what they do. A picture whose upload is gone is
 * left out. Nobody is pinged: posting it decides that.
 * @param draft Whether it's a preview of the draft, whose buttons do what the draft says rather than the posted version.
 */
export function buildCustomMessage(messageId: string, content: MessageContent, files: Map<string, LoadedFile>, draft = false): ResponsePayload {
  const container = new ContainerBuilder();
  if (content.color !== null) container.setAccentColor(content.color);
  const used = new Map<string, LoadedFile>();
  const urlOf = (picture: Picture) => {
    const url = pictureUrl(picture, files);
    if (url && 'upload' in picture.source) used.set(picture.source.upload, files.get(picture.source.upload)!);
    return url;
  };

  for (const block of content.blocks) {
    switch (block.type) {
      case 'text': {
        const text = new TextDisplayBuilder().setContent(block.text);
        const accessory = block.accessory;
        const url = accessory?.type === 'picture' ? urlOf(accessory.picture) : null;
        if (accessory?.type === 'picture' && url) {
          const thumbnail = new ThumbnailBuilder().setURL(url).setSpoiler(accessory.picture.spoiler);
          if (accessory.picture.description) thumbnail.setDescription(accessory.picture.description);
          container.addSectionComponents(new SectionBuilder().addTextDisplayComponents(text).setThumbnailAccessory(thumbnail));
        } else if (accessory?.type === 'button') {
          container.addSectionComponents(
            new SectionBuilder().addTextDisplayComponents(text).setButtonAccessory(buildButton(messageId, accessory.button, draft)),
          );
        } else {
          container.addTextDisplayComponents(text);
        }
        break;
      }
      case 'pictures': {
        const items = block.pictures.flatMap((picture) => {
          const url = urlOf(picture);
          if (!url) return [];
          const item = new MediaGalleryItemBuilder().setURL(url).setSpoiler(picture.spoiler);
          return [picture.description ? item.setDescription(picture.description) : item];
        });
        if (items.length > 0) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(items));
        break;
      }
      case 'divider':
        container.addSeparatorComponents(
          new SeparatorBuilder().setDivider(block.line).setSpacing(block.spacing === 'large' ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small),
        );
        break;
      case 'buttons':
        if (block.buttons.length > 0) {
          container.addActionRowComponents(
            new ActionRowBuilder<ButtonBuilder>().addComponents(block.buttons.map((button) => buildButton(messageId, button, draft))),
          );
        }
        break;
    }
  }

  const payload = quietMessageOf(container);
  return { ...payload, files: [...used.values()].map((file) => new AttachmentBuilder(Buffer.from(file.data), { name: attachmentName(file) })) };
}
