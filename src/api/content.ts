import { ApiError } from 'api/error';
import type { Box, CustomMessageInfo, Part, WelcomeBlock, WelcomeContent } from 'api/types';

import { DiscordLimits } from 'utility/discordLimits';
import { type CustomEmoji, MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import {
  type Block,
  blockComponents,
  blocksOf,
  BUTTON_COLORS,
  type ButtonAction,
  isBox,
  isButtonLink,
  mapBlocks,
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

export const asListOf =
  <T>(check: Check<T>, max: number): Check<T[]> =>
  (value) => {
    if (!Array.isArray(value) || value.length > max) throw invalid();
    return value.map(check);
  };

/** A list where nothing is there twice, by its ID. */
export const asUniqueList =
  <T>(check: Check<T>, max: number, idOf: (entry: T) => string): Check<T[]> =>
  (value) => {
    const list = asListOf(check, max)(value);
    if (new Set(list.map(idOf)).size !== list.length) throw invalid();
    return list;
  };

export const asOneOf =
  <T extends string>(options: readonly T[]): Check<T> =>
  (value) => {
    const option = options.find((candidate) => candidate === value);
    if (option === undefined) throw invalid();
    return option;
  };

/** IDs of parts and custom messages. Those of parts go into custom IDs, so they can't have a colon or be long. */
const asId: Check<string> = (value) => {
  if (typeof value !== 'string' || !/^[\w-]{1,32}$/.test(value)) throw invalid();
  return value;
};

export const asSnowflake: Check<string> = (value) => {
  if (typeof value !== 'string' || !/^\d{16,20}$/.test(value)) throw invalid();
  return value;
};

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
    id: asId(picture.id),
    source: { url },
    description: orNull(asText(MAX_PICTURE_DESCRIPTION_LENGTH))(picture.description),
    spoiler: asBoolean(picture.spoiler),
  };
};

const asAction: Check<ButtonAction> = (value) => {
  const action = asFields(value);
  if (action.type === 'role') return { type: 'role', roleId: asSnowflake(action.roleId), mode: asOneOf(ROLE_MODES)(action.mode) };
  if (action.type === 'message') return { type: 'message', messageId: asId(action.messageId) };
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
  return { id: asId(button.id), label, emoji, color: asOneOf(BUTTON_COLORS)(button.color), action: asAction(button.action) };
};

const asAccessory: Check<TextAccessory> = (value) => {
  const accessory = asFields(value);
  if (accessory.type === 'picture') return { type: 'picture', picture: asPicture(accessory.picture) };
  if (accessory.type === 'button') return { type: 'button', button: asButton(accessory.button) };
  throw invalid();
};

const asBlock: Check<WelcomeBlock> = (value) => {
  const block = asFields(value);
  const id = asId(block.id);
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
  blocksOf(content).flatMap((block) => {
    if (block.type === 'buttons') return block.buttons;
    return block.type === 'text' && block.accessory?.type === 'button' ? [block.accessory.button] : [];
  });

/**
 * Every button's emoji as Discord takes it: a standard one, or one of the server's written in full. Anything else, like one of another
 * server or a name that isn't one, is refused, as Discord wouldn't post the message.
 */
export function withButtonEmojis(content: WelcomeContent, emojis: Iterable<CustomEmoji>): WelcomeContent {
  const list = [...emojis];
  const checked = (button: MessageButton): MessageButton => {
    if (button.emoji === null) return button;
    const emoji = parseEmoji(button.emoji, list);
    if (!emoji) throw new ApiError('emoji');
    return { ...button, emoji };
  };
  return mapBlocks(content, (block): WelcomeBlock[] => {
    if (block.type === 'buttons') return [{ ...block, buttons: block.buttons.map(checked) }];
    if (block.type === 'text' && block.accessory?.type === 'button')
      return [{ ...block, accessory: { type: 'button', button: checked(block.accessory.button) } }];
    return [block];
  });
}

/** Refuse buttons that show a message which isn't the server's or isn't posted yet, besides the ones that were already there. */
export function checkShownMessages(content: WelcomeContent, current: WelcomeContent, messages: CustomMessageInfo[]) {
  const shownBy = (from: WelcomeContent) => welcomeButtonsOf(from).flatMap(({ action }) => (action.type === 'message' ? [action.messageId] : []));
  const allowed = new Set([...shownBy(current), ...messages.filter((message) => message.isPosted).map((message) => message.id)]);
  if (shownBy(content).some((id) => !allowed.has(id))) throw new ApiError('message');
}

/** Whether a block shows anything, which one that doesn't isn't kept for. */
const showsSomething = (block: WelcomeBlock) => {
  if (block.type === 'text') return block.text === null || block.text.trim() !== '';
  if (block.type === 'pictures') return block.pictures.length > 0;
  return block.type !== 'buttons' || block.buttons.length > 0;
};

const asBox: Check<Box<WelcomeBlock>> = (value) => {
  const box = asFields(value);
  return {
    id: asId(box.id),
    type: 'box',
    color: orNull(asColor)(box.color),
    spoiler: asBoolean(box.spoiler),
    blocks: asListOf(asBlock, MAX_MESSAGE_COMPONENTS)(box.blocks).filter(showsSomething),
  };
};

const asPart: Check<Part<WelcomeBlock>> = (value) => (asFields(value).type === 'box' ? asBox(value) : asBlock(value));

/** The content of a welcome or leave message, which Discord would take. */
export const asWelcomeContentInput: Check<WelcomeContent> = (value) => {
  const parts = asListOf(
    asPart,
    MAX_MESSAGE_COMPONENTS,
  )(asFields(value).parts)
    // What shows nothing isn't kept, like an empty box
    .filter((part) => (isBox(part) ? part.blocks.length > 0 : showsSomething(part)));
  const content: WelcomeContent = { parts };

  const blocks = blocksOf(content);
  if (blocks.length === 0) throw new ApiError('empty');
  // Parts are found by their IDs
  const ids = [...parts.map((part) => part.id), ...blocks.filter((block) => !parts.includes(block)).map((block) => block.id)];
  if (new Set(ids).size !== ids.length) throw invalid();
  // How many components a block takes doesn't depend on its text
  const components = parts.reduce(
    (sum, part) =>
      sum + (isBox(part) ? 1 + part.blocks.reduce((inside, block) => inside + blockComponents(withoutText(block)), 0) : blockComponents(withoutText(part))),
    0,
  );
  if (components > MAX_MESSAGE_COMPONENTS) throw new ApiError('tooMany');
  if (blocks.reduce((sum, block) => sum + (block.type === 'text' ? (block.text?.length ?? 0) : 0), 0) > DiscordLimits.messageTextLength) {
    throw new ApiError('tooLong');
  }
  return content;
};

/** A block as the message builder's, for counting its components: a text's words don't change how many it takes. */
const withoutText = (block: WelcomeBlock): Block => (block.type === 'text' ? { ...block, text: '' } : block);
