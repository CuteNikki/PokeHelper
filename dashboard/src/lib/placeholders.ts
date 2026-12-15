import { MEMBER, SAMPLE_NOW, type Server } from '@/lib/sample';

/** The bot's placeholders, with what they are. The names and styles are the ones the bot fills in. */

type PlaceholderKind = 'text' | 'date' | 'count';
interface Placeholder {
  name: string;
  description: string;
  kind: PlaceholderKind;
  value: (server: Server) => string | number;
}

/** Characters Discord would read as formatting, like the underscores of a name. */
const escapeMarkdown = (text: string) => text.replace(/[\\*_~`|]/g, '\\$&');

const SERVER_CREATED = Date.UTC(2021, 4, 8);
const RULES_CHANNEL = '2';

export const PLACEHOLDERS: Placeholder[] = [
  { name: 'user', description: 'Mentions them', kind: 'text', value: () => `<@${MEMBER.id}>` },
  { name: 'user.name', description: 'Their name on the server', kind: 'text', value: () => escapeMarkdown(MEMBER.name) },
  { name: 'user.username', description: 'Their username', kind: 'text', value: () => escapeMarkdown(MEMBER.username) },
  { name: 'user.avatar', description: 'A link to their avatar', kind: 'text', value: () => MEMBER.avatar },
  { name: 'user.createdAt', description: 'When they made their account', kind: 'date', value: () => MEMBER.createdAt },
  { name: 'user.joinedAt', description: 'When they joined', kind: 'date', value: () => MEMBER.joinedAt },
  { name: 'user.level', description: 'Their level here', kind: 'count', value: () => 12 },
  { name: 'user.id', description: 'Their ID', kind: 'text', value: () => MEMBER.id },
  { name: 'server', description: "The server's name", kind: 'text', value: (server) => escapeMarkdown(server.name) },
  { name: 'memberCount', description: 'How many members there are', kind: 'count', value: (server) => server.members },
  { name: 'server.rules', description: 'The rules channel', kind: 'text', value: () => `<#${RULES_CHANNEL}>` },
  { name: 'server.icon', description: "A link to the server's icon", kind: 'text', value: (server) => server.icon ?? '' },
  { name: 'server.banner', description: "A link to the server's banner", kind: 'text', value: (server) => server.banner ?? '' },
  { name: 'server.boosts', description: 'How many boosts it has', kind: 'count', value: () => 7 },
  { name: 'server.createdAt', description: 'When the server was made', kind: 'date', value: () => SERVER_CREATED },
  { name: 'now', description: 'Right now', kind: 'date', value: () => SAMPLE_NOW },
];

/** The placeholders that are pictures, for the picture picker. */
export const PICTURE_SOURCES = [
  { value: '{user.avatar}', label: 'Their avatar' },
  { value: '{server.icon}', label: 'Server icon' },
  { value: '{server.banner}', label: 'Server banner' },
];

/** The styles a date can have after a colon, like {user.joinedAt:duration}. All but the last are Discord's timestamps. */
const DATE_STYLES: Record<string, string | null> = { relative: 'R', date: 'd', datelong: 'D', time: 't', full: 'f', fulllong: 'F', duration: null };

export const PLACEHOLDER_PATTERN = /\{([\w.]+)(?::(\w+))?\}/g;

const DAY = 24 * 60 * 60 * 1000;
const UNITS: [string, number][] = [
  ['year', 365 * DAY],
  ['month', 30 * DAY],
  ['week', 7 * DAY],
  ['day', DAY],
];

function duration(ms: number) {
  for (const [unit, length] of UNITS) {
    const count = Math.floor(ms / length);
    if (count >= 1) return `${count} ${unit}${count === 1 ? '' : 's'}`;
  }
  return 'less than a day';
}

const ORDINAL_RULES = new Intl.PluralRules('en', { type: 'ordinal' });
const ORDINAL_ENDINGS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' };

/** One placeholder filled in, or null if it doesn't exist or doesn't take that style. */
function fill(name: string, style: string | undefined, server: Server): string | null {
  const placeholder = PLACEHOLDERS.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
  if (!placeholder) return null;
  const value = placeholder.value(server);
  if (placeholder.kind === 'date') {
    const discordStyle = DATE_STYLES[(style ?? 'relative').toLowerCase()];
    if (discordStyle === undefined) return null;
    return discordStyle === null ? duration(SAMPLE_NOW - Number(value)) : `<t:${Math.floor(Number(value) / 1000)}:${discordStyle}>`;
  }
  if (placeholder.kind === 'count') {
    const formatted = value.toLocaleString('en');
    if (style === undefined) return formatted;
    return style.toLowerCase() === 'ordinal' ? `${formatted}${ORDINAL_ENDINGS[ORDINAL_RULES.select(Number(value))] ?? 'th'}` : null;
  }
  return style === undefined ? String(value) : null;
}

/** Whether a placeholder exists. What it's filled with doesn't matter for that. */
export const isKnownPlaceholder = (name: string, style: string | undefined, server: Server) => fill(name, style, server) !== null;

/** Fill in the placeholders of a text. Ones that don't exist stay as they were typed, so a mistake shows. */
export const fillPlaceholders = (text: string, server: Server) =>
  text.replace(PLACEHOLDER_PATTERN, (match, name: string, style: string | undefined) => fill(name, style, server) ?? match);

export const unknownPlaceholders = (texts: string[], server: Server) => [
  ...new Set(
    texts.flatMap((text) =>
      [...text.matchAll(PLACEHOLDER_PATTERN)].filter(([, name, style]) => !isKnownPlaceholder(name, style, server)).map(([match]) => match),
    ),
  ),
];
