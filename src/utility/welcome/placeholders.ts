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
  /** The birthday it announces. */
  birthday?: BirthdayValues;
  /** The level up it announces. The user's level is the one that was reached. */
  levelUp?: LevelUpValues;
  /** The week or month it announces the winner of, who is the user. */
  winner?: WinnerValues;
  /** The roles that came with a level, in the line about them. */
  rewards?: { roleIds: string[] };
  /** The place in a ranking its line is about, which the user has. */
  place?: { position: number; xp: number; totalXp: number };
}

export interface BirthdayValues {
  /** The date they were born, of which only the day is told. */
  date: Date;
  /** How old they turn, or null for someone who doesn't show it. */
  age: number | null;
  /** What's said about the age, or null for the default. */
  line: string | null;
}

export interface LevelUpValues {
  oldLevel: number;
  /** All the XP they have, and how much more the next level takes. */
  totalXp: number;
  missingXp: number;
  /** Their place on the server's leaderboard, or null where nothing asked for it. */
  rank: number | null;
  /** Where they leveled up. */
  channelId: string;
  rewardRoleIds: string[];
  /** What's said about the roles, or null for the default. */
  line: string | null;
}

export interface WinnerValues {
  xp: number;
  totalXp: number;
  /** The role they got for it. */
  roleId: string | null;
  /** Who earned the most, the winner first, which can be more than the ranking shows, each with the values of their own line. */
  ranking: (PlaceholderValues & Required<Pick<PlaceholderValues, 'place'>>)[];
  /** How many earned any XP, and how much together. */
  members: number;
  membersXp: number;
  /** How each line of the ranking looks, or null for the default, and how many it has. */
  line: string | null;
  places: number;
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
/** Roles as a list in the server's language, like @a, @b and @c. */
const roleList = (roleIds: string[], t: Translate) => new Intl.ListFormat(t('locale'), { type: 'conjunction' }).format(roleIds.map(roleMention));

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
/** Each as it's written, for looking up what all of them need. */
export const ALL_PLACEHOLDERS = PLACEHOLDER_NAMES.map((name) => `{${name}}`);

/** The ones about a ticket, which only its first message has. */
export const TICKET_PLACEHOLDERS = {
  'ticket.number': text(({ ticket }) => ticket?.number ?? null),
  'ticket.type': text(({ ticket }) => (ticket ? escapeMarkdown(ticket.type) : null)),
  'ticket.staff': text(({ ticket }) => ticket?.staffRoleIds.map(roleMention).join(' ') ?? null),
} as const satisfies Record<string, Placeholder>;

/** The ones about a birthday, which only its announcement has. */
export const BIRTHDAY_PLACEHOLDERS = {
  age: count(({ birthday }) => birthday?.age ?? null),
  'age.text': text((values, t) => {
    const { birthday } = values;
    // A whole sentence, so there's nothing left of it for someone who doesn't show their age
    if (!birthday || birthday.age === null) return null;
    // It's in {age.text} itself, so it can't have that again
    return fillPlaceholders(birthday.line ?? defaultAgeLine(t), { ...values, birthday: { ...birthday, line: '' } }, t).text.trim();
  }),
  birthday: text(({ birthday }, t) => birthday?.date.toLocaleDateString(t('locale'), { month: 'long', day: 'numeric', timeZone: 'UTC' }) ?? null),
} as const satisfies Record<string, Placeholder>;
export const defaultAgeLine = (t: Translate) => t('birthday.announcement.age', { age: '{age}' });

/** The ones about a level up, which only its announcement has. */
export const LEVEL_UP_PLACEHOLDERS = {
  level: count(({ user }) => user.level),
  'level.rewards': text((values, t) => {
    const roleIds = values.levelUp?.rewardRoleIds ?? [];
    // A whole sentence, so there's nothing left of it without any
    if (roleIds.length === 0) return null;
    return fillPlaceholders(values.levelUp?.line ?? defaultRewardsLine(roleIds.length, t), rewardsLineValues(values, roleIds), t).text.trim();
  }),
  'level.roles': text(({ levelUp }, t) => (levelUp ? roleList(levelUp.rewardRoleIds, t) : null)),
  'level.old': count(({ levelUp }) => levelUp?.oldLevel ?? null),
  'level.next': count(({ user }) => (user.level ?? 0) + 1),
  'level.xp': count(({ levelUp }) => levelUp?.totalXp ?? null),
  'level.missingXp': count(({ levelUp }) => levelUp?.missingXp ?? null),
  'level.rank': count(({ levelUp }) => levelUp?.rank ?? null),
  'level.channel': text(({ levelUp }) => (levelUp ? channelMention(levelUp.channelId) : null)),
} as const satisfies Record<string, Placeholder>;

/** Everything about the user under another name, like {winner.joinedAt}. */
const userPlaceholdersAs = (name: string) =>
  Object.fromEntries(
    Object.entries<Placeholder>(PLACEHOLDERS)
      .filter(([placeholder]) => /^user(\.|$)/.test(placeholder))
      .map(([placeholder, value]) => [placeholder.replace('user', name), value]),
  );
/** Someone further down in the ranking, who may not be there. */
const runnerUpPlaceholders = (name: string, index: number): Record<string, Placeholder> => {
  const of = (values: PlaceholderValues) => values.winner?.ranking[index];
  return {
    [name]: text((values) => (of(values) ? userMention(of(values)!.user.id) : null)),
    [`${name}.name`]: text((values) => (of(values) ? escapeMarkdown(of(values)!.user.name) : null)),
    [`${name}.xp`]: count((values) => of(values)?.place.xp ?? null),
  };
};

/** The ones about a week or month, which only the announcements of its winner have. */
export const WINNER_PLACEHOLDERS: Record<string, Placeholder> = {
  winner: userPlaceholdersAs('winner').winner!,
  'winner.xp': count(({ winner }) => winner?.xp ?? null),
  ...userPlaceholdersAs('winner'),
  'winner.totalXp': count(({ winner }) => winner?.totalXp ?? null),
  'winner.role': text(({ winner }) => (winner?.roleId ? roleMention(winner.roleId) : null)),
  ranking: text(
    ({ winner }, t) =>
      winner?.ranking
        .slice(0, winner.places)
        .map((values) => fillPlaceholders(winner.line ?? defaultRankingLine(t), values, t).text.trim())
        .join('\n') ?? null,
  ),
  'ranking.members': count(({ winner }) => winner?.members ?? null),
  'ranking.xp': count(({ winner }) => winner?.membersXp ?? null),
  ...runnerUpPlaceholders('second', 1),
  ...runnerUpPlaceholders('third', 2),
};

// Two placeholders put in lines that can be written differently too, which take the general placeholders and some of their own

/** In the sentence about the roles that came with a level. */
const REWARDS_LINE_PLACEHOLDERS = {
  roles: text(({ rewards }, t) => (rewards ? roleList(rewards.roleIds, t) : null)),
  'roles.count': count(({ rewards }) => rewards?.roleIds.length ?? null),
} as const satisfies Record<string, Placeholder>;
export const defaultRewardsLine = (roles: number, t: Translate) => t('leveling.levelUp.rewards', { roles: '{roles}', count: roles });
/** It's in {level.rewards} itself, so it can't have that again. */
export const rewardsLineValues = (values: PlaceholderValues, roleIds: string[]): PlaceholderValues => ({
  ...values,
  levelUp: values.levelUp && { ...values.levelUp, rewardRoleIds: [] },
  rewards: { roleIds },
});

const MEDALS = ['🥇', '🥈', '🥉'];
/** In each line of a ranking, whose user is whoever has that place. */
const PLACE_PLACEHOLDERS = {
  position: count(({ place }) => place?.position ?? null),
  medal: text(({ place }, t) => (place ? (MEDALS[place.position - 1] ?? `${formatNumber(place.position, t)}.`) : null)),
  xp: count(({ place }) => place?.xp ?? null),
  level: count(({ user }) => user.level),
  totalXp: count(({ place }) => place?.totalXp ?? null),
} as const satisfies Record<string, Placeholder>;
export const defaultRankingLine = (t: Translate) => t('leveling.leaderboard.entry', { position: '{position}', user: '{user}', xp: '{xp}', level: '{level}' });

const byLowerNameOf = (placeholders: Record<string, Placeholder>) =>
  new Map(Object.entries(placeholders).map(([name, placeholder]) => [name.toLowerCase(), placeholder]));
const byLowerName = byLowerNameOf(PLACEHOLDERS);
/** The placeholders only some texts have, by what's in the values for them. */
const OWN_PLACEHOLDERS = (
  [
    ['ticket', TICKET_PLACEHOLDERS],
    ['birthday', BIRTHDAY_PLACEHOLDERS],
    ['rewards', REWARDS_LINE_PLACEHOLDERS],
    ['place', PLACE_PLACEHOLDERS],
    ['levelUp', LEVEL_UP_PLACEHOLDERS],
    ['winner', WINNER_PLACEHOLDERS],
  ] as const
).map(([key, placeholders]) => ({ key, names: Object.keys(placeholders), byLowerName: byLowerNameOf(placeholders) }));

/** The placeholder with that name, if the message the values are for has it. */
function findPlaceholder(name: string, values: PlaceholderValues): Placeholder | undefined {
  const lowerName = name.toLowerCase();
  return byLowerName.get(lowerName) ?? OWN_PLACEHOLDERS.find((own) => values[own.key] && own.byLowerName.has(lowerName))?.byLowerName.get(lowerName);
}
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
  const placeholder = findPlaceholder(name, values);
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
      if (typeof value !== 'number') return '';
      const formatted = formatNumber(value, t);
      return style === undefined ? formatted : t('welcome.placeholders.nth', { count: value, ordinal: true, number: formatted });
    }
  }
}

/** What every placeholder a text with these values has is filled with, by its name, its own first, for the dashboard's preview. */
export const filledPlaceholders = (values: PlaceholderValues, t: Translate) =>
  Object.fromEntries(
    [...OWN_PLACEHOLDERS.filter(({ key }) => values[key]).flatMap(({ names }) => names), ...PLACEHOLDER_NAMES].map((name) => [
      name,
      filledStyles(name, values, t),
    ]),
  );

/** What a placeholder is filled with in each style it takes, by the style in lower case, and by '' without one. */
export function filledStyles(name: string, values: PlaceholderValues, t: Translate): Record<string, string> {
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
