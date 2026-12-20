import type { CardDrawAnswer, CardPresetAnswer, CardsAnswer, CustomMessageInfo, PlaceholderAnswer, ServerAnswer, UploadedPicture } from 'bot/api';
import type { Card, CardKind, CardStarts } from 'bot/cards';

import type { ActionResult } from '@/lib/action';

/** Pictures put in a message as files. */
export interface Uploads {
  /** The ones there are, by their IDs. */
  files: ReadonlyMap<string, UploadedPicture>;
  /** The pictures whose file is being uploaded, by the pictures' own IDs. */
  uploading: ReadonlySet<string>;
  urlOf: (id: string) => string;
  /** Put a file in a picture, which changes once it's uploaded. */
  upload: (pictureId: string, file: File) => void;
}

/** What a message with drawn cards needs for them: the looks they can start from, and a way to draw one for whoever looks. */
export interface CardTools extends Omit<CardsAnswer<CardKind>, 'presets' | 'starts'> {
  starts: CardStarts;
  kind: CardKind;
  serverId: string;
  /** The first is the one new cards have. */
  presets: CardPresetAnswer[];
  draw: (card: Card) => Promise<ActionResult<CardDrawAnswer>>;
}

/** What a message is shown with: the server, and what its placeholders say for whoever is logged in. */
export interface MessageData {
  bot: { name: string; avatar: string };
  server: ServerAnswer;
  placeholders: Record<string, PlaceholderAnswer>;
  /** The server's custom messages, which a button can show. */
  customMessages: CustomMessageInfo[];
  /** Who else the placeholders mention, besides who is logged in. */
  people?: { id: string; name: string }[];
  /** Pictures from files, or none for messages that only take links. */
  uploads?: Uploads;
  /** Drawn cards, for messages that can have them, which those of tickets and role menus can't. */
  cards?: CardTools;
  /** When the placeholders were filled, in milliseconds. */
  now: number;
  /** What each placeholder and each style they can take are, in the page's language, by their names. */
  descriptions: { placeholders: Record<string, string>; styles: Record<string, string> };
}

/** Whether the message takes placeholders at all, which only those about a member do. */
export const hasPlaceholders = ({ placeholders }: MessageData) => Object.keys(placeholders).length > 0;

/** The general placeholders, in the order they're suggested. What each is comes with the page. */
const GENERAL_PLACEHOLDERS = [
  'user',
  'user.name',
  'user.username',
  'user.avatar',
  'user.createdAt',
  'user.joinedAt',
  'user.roles',
  'user.level',
  'user.id',
  'server',
  'memberCount',
  'server.rules',
  'server.description',
  'server.icon',
  'server.banner',
  'server.owner',
  'server.ownerId',
  'server.createdAt',
  'server.vanity',
  'server.boosts',
  'server.boostLevel',
  'server.channels',
  'server.roles',
  'server.emojis',
  'server.id',
  'now',
];

/** The same as another one. */
const isDuplicate = (name: string, placeholders: MessageData['placeholders']) =>
  name === 'server.name' || ('winner' in placeholders && /^user(\.|$)/.test(name));

/** The placeholders a text has, as they're suggested: the ones only texts like it have first, in the bot's order. */
export function placeholderNames({ placeholders }: MessageData) {
  const own = Object.keys(placeholders).filter((name) => !GENERAL_PLACEHOLDERS.includes(name));
  return [...own, ...GENERAL_PLACEHOLDERS.filter((name) => name in placeholders)].filter((name) => !isDuplicate(name, placeholders));
}

/** The placeholders that are pictures, for the picture picker, with their names in editor.pictures. */
export const PICTURE_SOURCES = [
  { value: '{alert.thumbnail}', label: 'thumbnail' },
  { value: '{user.avatar}', label: 'avatar' },
  { value: '{server.icon}', label: 'icon' },
  { value: '{server.banner}', label: 'banner' },
] as const;

/** The pictures the picker offers: those of the placeholders the message has, like a member's avatar only where it's about one. */
export const pictureSourcesOf = ({ placeholders }: MessageData) => PICTURE_SOURCES.filter(({ value }) => value.slice(1, -1) in placeholders);
export const pictureSource = (source: string) => PICTURE_SOURCES.find((entry) => entry.value.toLowerCase() === source.trim().toLowerCase());

export const isHttpsLink = (text: string) => !/\s/.test(text) && URL.canParse(text) && new URL(text).protocol === 'https:';

/** A placeholder with an optional style after a colon, or \{ for a brace that isn't one. */
export const PLACEHOLDER_PATTERN = /\\\{|\{([\w.]+)(?::(\w+))?\}/g;

/**
 * Before a style in what the bot filled a placeholder with, for its plain text, like `plain:relative`. A placeholder without it for a
 * style can only be a mention there, like a role.
 */
export const PLAIN = 'plain:';

/**
 * Where a text is: in a message, or where Discord shows text as it is, without markdown or mentions, like a button's label. A link is
 * plain too, with what's put in it made safe for a link.
 */
export type FillMode = 'text' | 'plain' | 'link';

/** One placeholder filled in, or null if it doesn't exist, doesn't take that style, or can't be plain where it has to be. */
function fill(name: string, style: string | undefined, { placeholders }: Pick<MessageData, 'placeholders'>, plain = false): string | null {
  const entry = Object.entries(placeholders).find(([candidate]) => candidate.toLowerCase() === name.toLowerCase());
  return entry?.[1][`${plain ? PLAIN : ''}${style?.toLowerCase() ?? ''}`] ?? null;
}

/** Whether a match of the pattern is a placeholder that exists, also as plain text where it has to be. What it's filled with doesn't matter. */
export const isKnownPlaceholder = ([, name, style]: RegExpExecArray, data: Pick<MessageData, 'placeholders'>, plain = false) =>
  name === undefined || fill(name, style, data, plain) !== null;

/** A value put in a link: as it is when it's a link itself, like {server.vanity}, or else made safe for one, like a name with spaces. */
const inLink = (value: string) => (isButtonLink(value) ? value : encodeURIComponent(value));

/** Fill in the placeholders of a text. Ones that don't exist stay as they were typed, so a mistake shows. */
export const fillPlaceholders = (text: string, data: Pick<MessageData, 'placeholders'>, mode: FillMode = 'text') =>
  text.replace(PLACEHOLDER_PATTERN, (match, name: string | undefined, style: string | undefined) => {
    if (name === undefined) return '{';
    const value = fill(name, style, data, mode !== 'text');
    if (value === null) return match;
    return mode === 'link' ? inLink(value) : value;
  });

/** Links a button can open, like the bot takes them. */
export const isButtonLink = (link: string) => !/\s/.test(link.trim()) && URL.canParse(link) && ['https:', 'http:', 'discord:'].includes(new URL(link).protocol);

/** What a placeholder is taken as, to check a link with some: a link when it's where the link starts, or else a word in it. */
const AS_LINK = 'https://discord.com';
const AS_WORD = 'x';

/**
 * Whether a button's link works once its placeholders are filled in, like the bot checks it: a link by itself, one with placeholders in
 * it, like `https://example.com/{user.id}`, or one that starts with one that's a link, like {server.vanity}.
 */
export function isLinkTemplate(url: string) {
  let first = true;
  const example = url.replace(PLACEHOLDER_PATTERN, (_match, name: string | undefined, _style: string | undefined, offset: number) => {
    const atStart = first && offset === 0;
    first = false;
    if (name === undefined) return '{';
    return atStart ? AS_LINK : AS_WORD;
  });
  return isButtonLink(example);
}

/** A picture's link, or null when it gives none, like the banner of a server without one. */
export function pictureUrl(source: string, data: MessageData) {
  const url = fillPlaceholders(source, data).trim();
  return isHttpsLink(url) ? url : null;
}

const matchesIn = (texts: string[]) => texts.flatMap((text) => [...text.matchAll(PLACEHOLDER_PATTERN)]);

/** The placeholders in texts that don't exist, also in plain ones like a button's label or link. */
export const unknownPlaceholders = (texts: string[], data: MessageData, plainTexts: string[] = []) => [
  ...new Set(
    matchesIn([...texts, ...plainTexts])
      .filter((match) => !isKnownPlaceholder(match, data))
      .map(([match]) => match),
  ),
];

/** The placeholders in plain texts, like a button's label or link, that exist but can only be a mention, like a role, which they can't show. */
export const mentionPlaceholders = (plainTexts: string[], data: MessageData) => [
  ...new Set(
    matchesIn(plainTexts)
      .filter((match) => isKnownPlaceholder(match, data) && !isKnownPlaceholder(match, data, true))
      .map(([match]) => match),
  ),
];
