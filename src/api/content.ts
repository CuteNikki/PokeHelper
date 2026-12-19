import type { Guild } from 'discord.js';

import { asCard } from 'api/cards';
import { ApiError } from 'api/error';
import type { Box, CustomMessageInfo, Part, SlotBlock, SlotName, SlotContent, WelcomeBlock, WelcomeContent } from 'api/types';

import { DiscordLimits } from 'utility/discordLimits';
import { type CustomEmoji, MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import {
  type Block,
  blockComponents,
  blocksOf,
  countCards,
  BUTTON_COLORS,
  type ButtonAction,
  isBox,
  isButtonLink,
  isSlot,
  mapBlocks,
  MAX_GALLERY_PICTURES,
  MAX_LINK_LENGTH,
  MAX_MESSAGE_COMPONENTS,
  MAX_MESSAGE_FILES,
  MAX_PICTURE_DESCRIPTION_LENGTH,
  type MessageButton,
  type MessageContent,
  type Picture,
  type PictureSource,
  ROLE_MODES,
  type TextAccessory,
  withoutSlots,
} from 'utility/messages/content';
import { type MentionTargets, mentionTargets } from 'utility/welcome/mentions';
import { isHttpsLink, isImageInput, isLinkTemplate } from 'utility/welcome/placeholders';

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

/** What Discord's IDs look like. */
export const SNOWFLAKE = /^\d{16,20}$/;

export const asSnowflake: Check<string> = (value) => {
  if (typeof value !== 'string' || !SNOWFLAKE.test(value)) throw invalid();
  return value;
};

const MAX_COLOR = 0xffffff;

const asColor: Check<number> = (value) => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_COLOR) throw invalid();
  return value;
};

const asPicture =
  (asSource: Check<PictureSource>): Check<Picture> =>
  (value) => {
    const picture = asFields(value);
    return {
      id: asId(picture.id),
      source: asSource(picture.source),
      description: orNull(asText(MAX_PICTURE_DESCRIPTION_LENGTH))(picture.description),
      spoiler: asBoolean(picture.spoiler),
    };
  };

/** A link to a picture, or one of the placeholders that are. */
const asWelcomeSource: Check<PictureSource> = (value) => {
  const url = asText(MAX_LINK_LENGTH)(asFields(value).url).trim();
  if (!isImageInput(url)) throw new ApiError('link');
  return { url };
};

/** A link to a picture, or one of the server's uploads, which are given by their IDs, or a card where the message can have them. */
const asCustomSource =
  (uploads: ReadonlySet<string>, hasCards = false): Check<PictureSource> =>
  (value) => {
    const source = asFields(value);
    if (hasCards && 'card' in source) return { card: asCard(source.card) };
    if ('upload' in source) {
      const upload = asId(source.upload);
      if (!uploads.has(upload)) throw new ApiError('upload');
      return { upload };
    }
    const url = asText(MAX_LINK_LENGTH)(source.url).trim();
    if (!isHttpsLink(url)) throw new ApiError('link');
    return { url };
  };

/** What a button does. On a message with placeholders, its link can have some too, which are filled in once it's posted. */
const asAction =
  (placeholders: boolean): Check<ButtonAction> =>
  (value) => {
    const action = asFields(value);
    if (action.type === 'role') return { type: 'role', roleId: asSnowflake(action.roleId), mode: asOneOf(ROLE_MODES)(action.mode) };
    if (action.type === 'message') return { type: 'message', messageId: asId(action.messageId) };
    if (action.type !== 'link') throw invalid();
    const url = asText(MAX_LINK_LENGTH)(action.url).trim();
    if (!(placeholders ? isLinkTemplate(url) : isButtonLink(url))) throw new ApiError('link');
    return { type: 'link', url };
  };

const asButton =
  (placeholders: boolean): Check<MessageButton> =>
  (value) => {
    const button = asFields(value);
    const label = orNull(asText(DiscordLimits.buttonLabelLength))(button.label)?.trim() || null;
    const emoji = orNull(asText(MAX_EMOJI_LENGTH))(button.emoji);
    // Discord refuses one with neither
    if (!label && !emoji) throw invalid();
    return { id: asId(button.id), label, emoji, color: asOneOf(BUTTON_COLORS)(button.color), action: asAction(placeholders)(button.action) };
  };

const asAccessory =
  ({ asSource, placeholders }: ContentRules): Check<TextAccessory> =>
  (value) => {
    const accessory = asFields(value);
    if (accessory.type === 'picture') return { type: 'picture', picture: asPicture(asSource)(accessory.picture) };
    if (accessory.type === 'button') return { type: 'button', button: asButton(placeholders)(accessory.button) };
    throw invalid();
  };

/** What a message takes: where its pictures can be from, and which of the bot's own parts it has to have. */
interface ContentRules {
  asSource: Check<PictureSource>;
  /** Whether its texts, labels and links can have placeholders, as messages about a member do. */
  placeholders: boolean;
  slots: readonly SlotName[];
}

const asBlock =
  (rules: ContentRules): Check<WelcomeBlock | SlotBlock> =>
  (value) => {
    const block = asFields(value);
    const id = asId(block.id);
    switch (block.type) {
      case 'text':
        if (typeof block.text === 'string' && block.text.length > DiscordLimits.messageTextLength) throw new ApiError('tooLong');
        return {
          id,
          type: 'text',
          text: orNull(asText(DiscordLimits.messageTextLength))(block.text),
          accessory: orNull(asAccessory(rules))(block.accessory),
        };
      case 'pictures':
        return { id, type: 'pictures', pictures: asListOf(asPicture(rules.asSource), MAX_GALLERY_PICTURES)(block.pictures) };
      case 'divider':
        return { id, type: 'divider', line: asBoolean(block.line), spacing: asOneOf(['small', 'large'])(block.spacing) };
      case 'buttons':
        return { id, type: 'buttons', buttons: asListOf(asButton(rules.placeholders), DiscordLimits.buttonsPerRow)(block.buttons) };
      case 'slot':
        return { id, type: 'slot', slot: asOneOf(rules.slots)(block.slot) };
      default:
        throw invalid();
    }
  };

/** Every button of the content, in order. */
export const welcomeButtonsOf = (content: SlotContent): MessageButton[] =>
  blocksOf(content).flatMap((block) => {
    if (block.type === 'buttons') return block.buttons;
    return block.type === 'text' && block.accessory?.type === 'button' ? [block.accessory.button] : [];
  });

/** The roles the buttons give or take. */
export const buttonRolesOf = (content: SlotContent) => welcomeButtonsOf(content).flatMap(({ action }) => (action.type === 'role' ? [action.roleId] : []));

/**
 * Every button's emoji as Discord takes it: a standard one, or one of the server's written in full. Anything else, like one of another
 * server or a name that isn't one, is refused, as Discord wouldn't post the message.
 * @param current Content whose emoji may stay as they are, like ones of a copied message.
 */
export function withButtonEmojis<C extends SlotContent>(content: C, emojis: Iterable<CustomEmoji>, current?: SlotContent): C {
  const list = [...emojis];
  const kept = new Set(current && welcomeButtonsOf(current).map((button) => button.emoji));
  const checked = (button: MessageButton): MessageButton => {
    if (button.emoji === null || kept.has(button.emoji)) return button;
    const emoji = parseEmoji(button.emoji, list);
    if (!emoji) throw new ApiError('emoji');
    return { ...button, emoji };
  };
  // Only buttons change, so it stays the kind of content it was
  return mapBlocks(content, (block): (WelcomeBlock | SlotBlock)[] => {
    if (block.type === 'buttons') return [{ ...block, buttons: block.buttons.map(checked) }];
    if (block.type === 'text' && block.accessory?.type === 'button')
      return [{ ...block, accessory: { type: 'button', button: checked(block.accessory.button) } }];
    return [block];
  }) as C;
}

/** Refuse buttons that show a message which isn't the server's or isn't posted yet, besides the ones that were already there. */
export function checkShownMessages(content: SlotContent, current: SlotContent, messages: CustomMessageInfo[]) {
  const shownBy = (from: SlotContent) => welcomeButtonsOf(from).flatMap(({ action }) => (action.type === 'message' ? [action.messageId] : []));
  const allowed = new Set([...shownBy(current), ...messages.filter((message) => message.isPosted).map((message) => message.id)]);
  if (shownBy(content).some((id) => !allowed.has(id))) throw new ApiError('message');
}

/** Change every text of the content, like between mentions and names. */
export function mapTexts<C extends SlotContent>(content: C, change: (text: string, targets: MentionTargets) => string, guild: Guild): C {
  const targets = mentionTargets(guild);
  return mapBlocks(content, (block): (WelcomeBlock | SlotBlock)[] => [
    block.type === 'text' && block.text !== null ? { ...block, text: change(block.text, targets) } : block,
  ]) as C;
}

/** Whether a block shows anything, which one that doesn't isn't kept for. */
const showsSomething = (block: WelcomeBlock | SlotBlock) => {
  if (block.type === 'text') return block.text === null || block.text.trim() !== '';
  if (block.type === 'pictures') return block.pictures.length > 0;
  return block.type !== 'buttons' || block.buttons.length > 0;
};

const asBox =
  (rules: ContentRules): Check<Box<WelcomeBlock | SlotBlock>> =>
  (value) => {
    const box = asFields(value);
    return {
      id: asId(box.id),
      type: 'box',
      color: orNull(asColor)(box.color),
      spoiler: asBoolean(box.spoiler),
      blocks: asListOf(asBlock(rules), MAX_MESSAGE_COMPONENTS)(box.blocks).filter(showsSomething),
    };
  };

const asPart =
  (rules: ContentRules): Check<Part<WelcomeBlock | SlotBlock>> =>
  (value) =>
    asFields(value).type === 'box' ? asBox(rules)(value) : asBlock(rules)(value);

/** Refuse texts that are longer together than they can be. */
export function checkTextLength(content: SlotContent, max: number) {
  const length = blocksOf(content).reduce((sum, block) => sum + (block.type === 'text' ? (block.text?.length ?? 0) : 0), 0);
  if (length > max) throw new ApiError('tooLong');
}

/** Content that fits in a message and has all slots it needs, though it may be empty. */
const asAnyContent =
  (rules: ContentRules): Check<SlotContent> =>
  (value) => {
    const parts = asListOf(
      asPart(rules),
      MAX_MESSAGE_COMPONENTS,
    )(asFields(value).parts)
      // What shows nothing isn't kept, like an empty box
      .filter((part) => (isBox(part) ? part.blocks.length > 0 : showsSomething(part)));
    const content: SlotContent = { parts };

    const blocks = blocksOf(content);
    // Each of them once. Ones it can't have were refused above
    const slots = blocks.filter(isSlot).map(({ slot }) => slot);
    if (slots.length !== rules.slots.length || rules.slots.some((slot) => !slots.includes(slot))) throw invalid();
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
    // Each is a file of its own
    if (countCards(mapBlocks(content, (block) => [withoutText(block)])) > MAX_MESSAGE_FILES) throw new ApiError('uploads');
    checkTextLength(content, DiscordLimits.messageTextLength);
    return content;
  };

/** A picture of a welcome or leave message, which can also be a card the bot draws for each member. */
const asCardOrWelcomeSource: Check<PictureSource> = (value) => {
  const source = asFields(value);
  return 'card' in source ? { card: asCard(source.card) } : asWelcomeSource(source);
};

/** The content of a welcome or leave message, which Discord would take. */
export const asWelcomeContentInput: Check<WelcomeContent> = (value) => {
  const content = withoutSlots(asAnyContent({ asSource: asCardOrWelcomeSource, placeholders: true, slots: [] })(value));
  if (blocksOf(content).length === 0) throw new ApiError('empty');
  return content;
};

/** What the messages with slots take, besides their parts. */
interface SlotRules {
  slots: readonly SlotName[];
  /** The texts that have a default, which is what null is, by their IDs. */
  defaultTexts: readonly string[];
  /** Whether it's about a member, so a picture can be a placeholder like {user.avatar}. */
  hasMember: boolean;
  /** Whether a picture can be a card the bot draws for each message. */
  hasCards?: boolean;
}

/** The content of a message with slots, the bot's own parts, so it's never empty. */
export const asSlotContentInput =
  ({ slots, defaultTexts, hasMember, hasCards = false }: SlotRules): Check<SlotContent> =>
  (value) => {
    const asSource = hasMember ? (hasCards ? asCardOrWelcomeSource : asWelcomeSource) : asCustomSource(new Set(), hasCards);
    const content = asAnyContent({ asSource, placeholders: hasMember, slots })(value);
    if (blocksOf(content).some((block) => block.type === 'text' && block.text === null && !defaultTexts.includes(block.id))) throw invalid();
    return content;
  };

/**
 * The draft of a custom message, which may still be empty. It has no default texts, and its cards are about the server.
 * @param uploads The IDs of the server's uploaded pictures.
 */
export const asDraftInput =
  (uploads: ReadonlySet<string>): Check<MessageContent> =>
  (value) =>
    mapBlocks(withoutSlots(asAnyContent({ asSource: asCustomSource(uploads, true), placeholders: false, slots: [] })(value)), (block): Block[] => {
      if (block.type !== 'text') return [block];
      if (block.text === null) throw invalid();
      return [{ ...block, text: block.text }];
    });

/** A block as the message builder's, for counting its components: a text's words don't change how many it takes. */
const withoutText = (block: WelcomeBlock | SlotBlock): Block | SlotBlock => (block.type === 'text' ? { ...block, text: '' } : block);
