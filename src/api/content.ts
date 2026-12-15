import { ApiError } from 'api/error';
import type { WelcomeBlock, WelcomeContent } from 'api/types';

import { DiscordLimits } from 'utility/discordLimits';
import {
  blockComponents,
  BUTTON_COLORS,
  type ButtonAction,
  isButtonLink,
  MAX_GALLERY_PICTURES,
  MAX_LINK_LENGTH,
  MAX_MESSAGE_COMPONENTS,
  MAX_PICTURE_DESCRIPTION_LENGTH,
  type MessageButton,
  type Picture,
  ROLE_MODES,
  type TextAccessory,
} from 'utility/messages/content';
import { isImageInput } from 'utility/welcome/placeholders';

/**
 * Reads what the dashboard sent, trusting nothing about it: everything is checked and copied over by name, so nothing else ends up in the
 * database. What isn't what the page sends is `invalid`, and what someone can get wrong there has an error of its own.
 */

type Fields = Record<string, unknown>;
type Check<T> = (value: unknown) => T;

const invalid = () => new ApiError('invalid');

export const asFields: Check<Fields> = (value) => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid();
  return value as Fields;
};

export const asBoolean: Check<boolean> = (value) => {
  if (typeof value !== 'boolean') throw invalid();
  return value;
};

export const asText =
  (maxLength: number): Check<string> =>
  (value) => {
    if (typeof value !== 'string' || value.length > maxLength) throw invalid();
    return value;
  };

export const orNull =
  <T>(check: Check<T>): Check<T | null> =>
  (value) =>
    value === null ? null : check(value);

const asListOf =
  <T>(check: Check<T>, max: number): Check<T[]> =>
  (value) => {
    if (!Array.isArray(value) || value.length > max) throw invalid();
    return value.map(check);
  };

export const asOneOf =
  <T extends string>(options: readonly T[]): Check<T> =>
  (value) => {
    const option = options.find((candidate) => candidate === value);
    if (option === undefined) throw invalid();
    return option;
  };

/** IDs of parts, which go into custom IDs, so they can't have a colon or be long. */
const asPartId: Check<string> = (value) => {
  if (typeof value !== 'string' || !/^[\w-]{1,32}$/.test(value)) throw invalid();
  return value;
};

export const asSnowflake: Check<string> = (value) => {
  if (typeof value !== 'string' || !/^\d{16,20}$/.test(value)) throw invalid();
  return value;
};

/** Like an emoji as it's written in a message, or a unicode one. */
const MAX_EMOJI_LENGTH = 64;
const MAX_COLOR = 0xffffff;

const asColor: Check<number> = (value) => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_COLOR) throw invalid();
  return value;
};

const asPicture: Check<Picture> = (value) => {
  const picture = asFields(value);
  const url = asText(MAX_LINK_LENGTH)(asFields(picture.source).url).trim();
  if (!isImageInput(url)) throw new ApiError('link');
  return {
    id: asPartId(picture.id),
    source: { url },
    description: orNull(asText(MAX_PICTURE_DESCRIPTION_LENGTH))(picture.description),
    spoiler: asBoolean(picture.spoiler),
  };
};

const asAction: Check<ButtonAction> = (value) => {
  const action = asFields(value);
  if (action.type === 'role') return { type: 'role', roleId: asSnowflake(action.roleId), mode: asOneOf(ROLE_MODES)(action.mode) };
  if (action.type !== 'link') throw invalid();
  const url = asText(MAX_LINK_LENGTH)(action.url).trim();
  if (!isButtonLink(url)) throw new ApiError('link');
  return { type: 'link', url };
};

const asButton: Check<MessageButton> = (value) => {
  const button = asFields(value);
  const label = orNull(asText(DiscordLimits.buttonLabelLength))(button.label)?.trim() || null;
  const emoji = orNull(asText(MAX_EMOJI_LENGTH))(button.emoji);
  // Discord refuses one with neither
  if (!label && !emoji) throw invalid();
  return { id: asPartId(button.id), label, emoji, color: asOneOf(BUTTON_COLORS)(button.color), action: asAction(button.action) };
};

const asAccessory: Check<TextAccessory> = (value) => {
  const accessory = asFields(value);
  if (accessory.type === 'picture') return { type: 'picture', picture: asPicture(accessory.picture) };
  if (accessory.type === 'button') return { type: 'button', button: asButton(accessory.button) };
  throw invalid();
};

const asBlock: Check<WelcomeBlock> = (value) => {
  const block = asFields(value);
  const id = asPartId(block.id);
  switch (block.type) {
    case 'text':
      if (typeof block.text === 'string' && block.text.length > DiscordLimits.messageTextLength) throw new ApiError('tooLong');
      return { id, type: 'text', text: orNull(asText(DiscordLimits.messageTextLength))(block.text), accessory: orNull(asAccessory)(block.accessory) };
    case 'pictures':
      return { id, type: 'pictures', pictures: asListOf(asPicture, MAX_GALLERY_PICTURES)(block.pictures) };
    case 'divider':
      return { id, type: 'divider', line: asBoolean(block.line), spacing: asOneOf(['small', 'large'])(block.spacing) };
    case 'buttons':
      return { id, type: 'buttons', buttons: asListOf(asButton, DiscordLimits.buttonsPerRow)(block.buttons) };
    default:
      throw invalid();
  }
};

/** Every button of the content, in order. */
export const welcomeButtonsOf = (content: WelcomeContent): MessageButton[] =>
  content.blocks.flatMap((block) => {
    if (block.type === 'buttons') return block.buttons;
    return block.type === 'text' && block.accessory?.type === 'button' ? [block.accessory.button] : [];
  });

/** The content of a welcome or leave message, which Discord would take. */
export const asWelcomeContentInput: Check<WelcomeContent> = (value) => {
  const content = asFields(value);
  const color = orNull(asColor)(content.color);
  const blocks = asListOf(
    asBlock,
    MAX_MESSAGE_COMPONENTS,
  )(content.blocks).filter((block) => {
    // What shows nothing isn't kept
    if (block.type === 'text') return block.text === null || block.text.trim() !== '';
    if (block.type === 'pictures') return block.pictures.length > 0;
    return block.type !== 'buttons' || block.buttons.length > 0;
  });

  if (blocks.length === 0) throw new ApiError('empty');
  // How many parts a block takes doesn't depend on its text
  const parts = blocks.reduce((sum, block) => sum + blockComponents(block.type === 'text' ? { ...block, text: '' } : block), 1);
  if (parts > MAX_MESSAGE_COMPONENTS) throw new ApiError('tooMany');
  if (blocks.reduce((sum, block) => sum + (block.type === 'text' ? (block.text?.length ?? 0) : 0), 0) > DiscordLimits.messageTextLength) {
    throw new ApiError('tooLong');
  }
  return { color, blocks };
};
