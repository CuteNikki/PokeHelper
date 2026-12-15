import type { PlaceholderAnswer, ServerAnswer } from 'bot/api';

/** What a message is shown with: the server, and what its placeholders say for whoever is logged in. */
export interface MessageData {
  bot: { name: string; avatar: string };
  server: ServerAnswer;
  placeholders: Record<string, PlaceholderAnswer>;
  /** When the placeholders were filled, in milliseconds. */
  now: number;
}

/** What each of the bot's placeholders is, in the order they're suggested. */
const DESCRIPTIONS: Record<string, string> = {
  user: 'Mentions them',
  'user.name': 'Their name on the server',
  'user.username': 'Their username',
  'user.avatar': 'A link to their avatar',
  'user.createdAt': 'When they made their account',
  'user.joinedAt': 'When they joined',
  'user.roles': 'Their roles',
  'user.level': 'Their level here',
  'user.id': 'Their ID',
  server: "The server's name",
  memberCount: 'How many members there are',
  'server.rules': 'The rules channel',
  'server.description': "The server's description",
  'server.icon': "A link to the server's icon",
  'server.banner': "A link to the server's banner",
  'server.owner': 'Mentions the owner',
  'server.ownerId': "The owner's ID",
  'server.createdAt': 'When the server was made',
  'server.vanity': "The server's own invite link",
  'server.boosts': 'How many boosts it has',
  'server.boostLevel': 'Its boost level',
  'server.channels': 'How many channels it has',
  'server.roles': 'How many roles it has',
  'server.emojis': 'How many emojis it has',
  'server.id': "The server's ID",
  now: 'When the message is posted',
};
export const PLACEHOLDERS = Object.entries(DESCRIPTIONS).map(([name, description]) => ({ name, description }));

/** The placeholders that are pictures, for the picture picker. */
export const PICTURE_SOURCES = [
  { value: '{user.avatar}', label: 'Their avatar' },
  { value: '{server.icon}', label: 'Server icon' },
  { value: '{server.banner}', label: 'Server banner' },
];
export const pictureSource = (source: string) => PICTURE_SOURCES.find((entry) => entry.value.toLowerCase() === source.trim().toLowerCase());

const isHttpsLink = (text: string) => !/\s/.test(text) && URL.canParse(text) && new URL(text).protocol === 'https:';
/** Whether it's what the bot takes for a picture. */
export const isPictureSource = (source: string) => pictureSource(source) !== undefined || isHttpsLink(source.trim());

/** A placeholder with an optional style after a colon, or \{ for a brace that isn't one. */
export const PLACEHOLDER_PATTERN = /\\\{|\{([\w.]+)(?::(\w+))?\}/g;

/** One placeholder filled in, or null if it doesn't exist or doesn't take that style. */
function fill(name: string, style: string | undefined, { placeholders }: MessageData): string | null {
  const entry = Object.entries(placeholders).find(([candidate]) => candidate.toLowerCase() === name.toLowerCase());
  return entry?.[1][style?.toLowerCase() ?? ''] ?? null;
}

/** Whether a match of the pattern is a placeholder that exists. What it's filled with doesn't matter for that. */
export const isKnownPlaceholder = ([, name, style]: RegExpExecArray, data: MessageData) => name === undefined || fill(name, style, data) !== null;

/** Fill in the placeholders of a text. Ones that don't exist stay as they were typed, so a mistake shows. */
export const fillPlaceholders = (text: string, data: MessageData) =>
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
