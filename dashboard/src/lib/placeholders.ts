import type { CustomMessageInfo, PlaceholderAnswer, ServerAnswer, UploadedPicture } from 'bot/api';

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
  { value: '{user.avatar}', label: 'avatar' },
  { value: '{server.icon}', label: 'icon' },
  { value: '{server.banner}', label: 'banner' },
] as const;
export const pictureSource = (source: string) => PICTURE_SOURCES.find((entry) => entry.value.toLowerCase() === source.trim().toLowerCase());

export const isHttpsLink = (text: string) => !/\s/.test(text) && URL.canParse(text) && new URL(text).protocol === 'https:';

/** A placeholder with an optional style after a colon, or \{ for a brace that isn't one. */
export const PLACEHOLDER_PATTERN = /\\\{|\{([\w.]+)(?::(\w+))?\}/g;

/** One placeholder filled in, or null if it doesn't exist or doesn't take that style. */
function fill(name: string, style: string | undefined, { placeholders }: Pick<MessageData, 'placeholders'>): string | null {
  const entry = Object.entries(placeholders).find(([candidate]) => candidate.toLowerCase() === name.toLowerCase());
  return entry?.[1][style?.toLowerCase() ?? ''] ?? null;
}

/** Whether a match of the pattern is a placeholder that exists. What it's filled with doesn't matter for that. */
export const isKnownPlaceholder = ([, name, style]: RegExpExecArray, data: MessageData) => name === undefined || fill(name, style, data) !== null;

/** Fill in the placeholders of a text. Ones that don't exist stay as they were typed, so a mistake shows. */
export const fillPlaceholders = (text: string, data: Pick<MessageData, 'placeholders'>) =>
  text.replace(PLACEHOLDER_PATTERN, (match, name: string | undefined, style: string | undefined) =>
    name === undefined ? '{' : (fill(name, style, data) ?? match),
  );

/** A picture's link, or null when it gives none, like the banner of a server without one. */
export function pictureUrl(source: string, data: MessageData) {
  const url = fillPlaceholders(source, data).trim();
  return isHttpsLink(url) ? url : null;
}

export const unknownPlaceholders = (texts: string[], data: MessageData) => [
  ...new Set(texts.flatMap((text) => [...text.matchAll(PLACEHOLDER_PATTERN)].filter((match) => !isKnownPlaceholder(match, data)).map(([match]) => match))),
];
