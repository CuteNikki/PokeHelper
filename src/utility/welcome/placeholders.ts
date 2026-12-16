import { channelMention, escapeMarkdown, roleMention, type TimestampStylesString, time, userMention } from 'discord.js';

import { DAY, formatNumber, HOUR, MINUTE } from 'utility/duration';
import type { Translate } from 'utility/i18next';

/** What placeholders are filled with, gathered from the member and the server beforehand, so filling them doesn't need Discord. */
export interface PlaceholderValues {
  user: {
    id: string;
    /** The name shown in the server, which is their global name or username until they set a nickname. */
    name: string;
    username: string;
    avatar: string;
    createdAt: number;
    /** Unknown for someone who left while the bot didn't know them. */
    joinedAt: number | null;
    /** Their roles, highest first, without @everyone. */
    roleIds: string[];
    /** Their level, or null where leveling isn't used. */
    level: number | null;
  };
  server: {
    id: string;
    name: string;
    description: string | null;
    icon: string | null;
    banner: string | null;
    ownerId: string;
    createdAt: number;
    rulesChannelId: string | null;
    vanityCode: string | null;
    boosts: number;
    boostLevel: number;
    channels: number;
    roles: number;
    emojis: number;
    memberCount: number;
  };
  now: number;
  /** The ticket it's the first message of, which has placeholders of its own. */
  ticket?: { number: number; type: string; staffRoleIds: string[] };
}

/** How a date is written: as one of Discord's timestamps, shown in each reader's own timezone and language, or how long ago it was. */
export const DATE_STYLES = {
  relative: 'R',
  date: 'd',
  dateLong: 'D',
  time: 't',
  full: 'f',
  fullLong: 'F',
  duration: null,
} as const satisfies Record<string, TimestampStylesString | null>;

export type DateStyle = keyof typeof DATE_STYLES;
const DEFAULT_DATE_STYLE: DateStyle = 'relative';

const YEAR = 365 * DAY;
const MONTH = 30 * DAY;
const WEEK = 7 * DAY;
/** The units a duration is written in, largest first. Only the largest that fits is used, like `3 months`, which reads well in a sentence. */
const DURATION_UNITS = [
  ['years', YEAR],
  ['months', MONTH],
  ['weeks', WEEK],
  ['days', DAY],
  ['hours', HOUR],
  ['minutes', MINUTE],
] as const;

/** How long a time is, in words, with only its largest unit, like `3 months` or `1 day`. */
export function formatLongDuration(ms: number, t: Translate): string {
  for (const [unit, length] of DURATION_UNITS) {
    const count = Math.floor(ms / length);
    if (count >= 1) return t(`welcome.duration.${unit}`, { count, number: formatNumber(count, t) });
  }
  return t('welcome.duration.lessThanMinute');
}

type Kind = 'text' | 'date' | 'count';

interface Placeholder {
  /** Text placeholders take no style, dates take a date style, and counts can be written as an ordinal, like `42nd`. */
  kind: Kind;
  /** The value, as a timestamp in milliseconds for dates, or null where there's none, like a server without a banner. */
  value: (values: PlaceholderValues, t: Translate) => string | number | null;
}

const text = (value: Placeholder['value']): Placeholder => ({ kind: 'text', value });
const date = (value: (values: PlaceholderValues) => number | null): Placeholder => ({ kind: 'date', value });
const count = (value: (values: PlaceholderValues) => number | null): Placeholder => ({ kind: 'count', value });

/** Every placeholder, by its name in the order they're listed. Names are matched without minding case. */
export const PLACEHOLDERS = {
  user: text(({ user }) => userMention(user.id)),
  'user.name': text(({ user }) => escapeMarkdown(user.name)),
  'user.username': text(({ user }) => escapeMarkdown(user.username)),
  'user.id': text(({ user }) => user.id),
  'user.avatar': text(({ user }) => user.avatar),
  'user.createdAt': date(({ user }) => user.createdAt),
  'user.joinedAt': date(({ user }) => user.joinedAt),
  'user.roles': text(({ user }, t) => (user.roleIds.length > 0 ? user.roleIds.map(roleMention).join(', ') : t('welcome.placeholders.noRoles'))),
  'user.level': count(({ user }) => user.level ?? 0),
  server: text(({ server }) => escapeMarkdown(server.name)),
  'server.name': text(({ server }) => escapeMarkdown(server.name)),
  'server.id': text(({ server }) => server.id),
  'server.description': text(({ server }) => (server.description ? escapeMarkdown(server.description) : null)),
  'server.icon': text(({ server }) => server.icon),
  'server.banner': text(({ server }) => server.banner),
  'server.owner': text(({ server }) => userMention(server.ownerId)),
  'server.ownerId': text(({ server }) => server.ownerId),
  'server.createdAt': date(({ server }) => server.createdAt),
  'server.rules': text(({ server }) => (server.rulesChannelId ? channelMention(server.rulesChannelId) : null)),
  'server.vanity': text(({ server }) => (server.vanityCode ? `https://discord.gg/${server.vanityCode}` : null)),
  'server.boosts': count(({ server }) => server.boosts),
  'server.boostLevel': count(({ server }) => server.boostLevel),
  'server.channels': count(({ server }) => server.channels),
  'server.roles': count(({ server }) => server.roles),
  'server.emojis': count(({ server }) => server.emojis),
  memberCount: count(({ server }) => server.memberCount),
  now: date(({ now }) => now),
} as const satisfies Record<string, Placeholder>;

export type PlaceholderName = keyof typeof PLACEHOLDERS;
export const PLACEHOLDER_NAMES = Object.keys(PLACEHOLDERS) as PlaceholderName[];

/** The ones about a ticket, which only its first message has. */
export const TICKET_PLACEHOLDERS = {
  'ticket.number': text(({ ticket }) => ticket?.number ?? null),
  'ticket.type': text(({ ticket }) => (ticket ? escapeMarkdown(ticket.type) : null)),
  'ticket.staff': text(({ ticket }) => ticket?.staffRoleIds.map(roleMention).join(' ') ?? null),
} as const satisfies Record<string, Placeholder>;

export type TicketPlaceholderName = keyof typeof TICKET_PLACEHOLDERS;
export const TICKET_PLACEHOLDER_NAMES = Object.keys(TICKET_PLACEHOLDERS) as TicketPlaceholderName[];

const byLowerNameOf = (placeholders: Record<string, Placeholder>) =>
  new Map(Object.entries(placeholders).map(([name, placeholder]) => [name.toLowerCase(), placeholder]));
const byLowerName = byLowerNameOf(PLACEHOLDERS);
const ticketsByLowerName = byLowerNameOf(TICKET_PLACEHOLDERS);
const dateStyles = new Map<string, DateStyle>(Object.keys(DATE_STYLES).map((style) => [style.toLowerCase(), style as DateStyle]));
const ORDINAL = 'ordinal';

/** The placeholders that are a picture's link, which the image setting takes in place of a link. */
export const IMAGE_PLACEHOLDERS = ['{server.banner}', '{server.icon}', '{user.avatar}'] as const;

/** A placeholder like `{user.joinedAt:duration}`, with an optional style after a colon, or `\{` for a brace that isn't one. */
const PATTERN = /\\\{|\{([\w.]+)(?::(\w+))?\}/g;

/** How a date placeholder is written in a style. */
function formatDate(value: number, style: DateStyle, now: number, t: Translate): string {
  const discordStyle = DATE_STYLES[style];
  if (discordStyle === null) return formatLongDuration(Math.max(0, now - value), t);
  return time(Math.floor(value / 1000), discordStyle);
}

/** One placeholder filled in, or null if there's no such placeholder or it can't take that style. */
function fill(name: string, style: string | undefined, values: PlaceholderValues, t: Translate): string | null {
  const placeholder = byLowerName.get(name.toLowerCase()) ?? (values.ticket && ticketsByLowerName.get(name.toLowerCase()));
  if (!placeholder) return null;
  const value = placeholder.value(values, t);

  switch (placeholder.kind) {
    case 'text':
      if (style !== undefined) return null;
      return value === null ? '' : String(value);
    case 'date': {
      const dateStyle = style === undefined ? DEFAULT_DATE_STYLE : dateStyles.get(style.toLowerCase());
      if (!dateStyle) return null;
      return typeof value === 'number' ? formatDate(value, dateStyle, values.now, t) : t('welcome.placeholders.unknown');
    }
    case 'count': {
      if (style !== undefined && style.toLowerCase() !== ORDINAL) return null;
      const number = typeof value === 'number' ? value : 0;
      const formatted = formatNumber(number, t);
      return style === undefined ? formatted : t('welcome.placeholders.nth', { count: number, ordinal: true, number: formatted });
    }
  }
}

/** What a placeholder is filled with in each style it takes, by the style in lower case, and by '' without one. */
export function filledStyles(name: PlaceholderName | TicketPlaceholderName, values: PlaceholderValues, t: Translate): Record<string, string> {
  const filled = [undefined, ...dateStyles.keys(), ORDINAL].map((style) => [style ?? '', fill(name, style, values, t)] as const);
  return Object.fromEntries(filled.filter((entry): entry is [string, string] => entry[1] !== null));
}

/**
 * Fill in the placeholders of a text. Ones that don't exist, or with a style they don't take, are left as they were typed,
 * so a mistake shows instead of vanishing, and are returned to warn about.
 */
export function fillPlaceholders(text: string, values: PlaceholderValues, t: Translate): { text: string; unknown: string[] } {
  const unknown = new Set<string>();
  const filled = text.replace(PATTERN, (match, name: string | undefined, style: string | undefined) => {
    if (name === undefined) return '{';
    const value = fill(name, style, values, t);
    if (value === null) unknown.add(match);
    return value ?? match;
  });
  return { text: filled, unknown: [...unknown] };
}

/** Whether an image setting is a picture placeholder or an https link, which is all Discord shows. */
export function isImageInput(input: string): boolean {
  const trimmed = input.trim();
  return IMAGE_PLACEHOLDERS.some((placeholder) => placeholder.toLowerCase() === trimmed.toLowerCase()) || isHttpsLink(trimmed);
}

/** Whether a text is a link Discord can show a picture from. */
export function isHttpsLink(text: string): boolean {
  if (/\s/.test(text)) return false;
  try {
    return new URL(text).protocol === 'https:';
  } catch {
    return false;
  }
}
