import { channelMention, escapeMarkdown, roleMention, type TimestampStylesString, time, userMention } from 'discord.js';

import { DAY, formatNumber, HOUR, MINUTE } from 'utility/duration';
import type { Translate } from 'utility/i18next';
import { isButtonLink } from 'utility/messages/content';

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
    /** All the XP they have, looked up with their level, which a card's level bar shows. */
    xp?: number | null;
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
  /** The round it announces the winner of, who is the user. */
  winner?: WinnerValues;
  /** The video, stream or post a social alert is about. */
  alert?: AlertValues;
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
  /** What the round is called. */
  round: string;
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

export interface AlertValues {
  title: string;
  url: string;
  /** Who posted it, like the channel's name. */
  author: string;
  /** A picture of it, like a video's thumbnail, or null when it has none. */
  thumbnail: string | null;
  /** Where it's from, like YouTube, in the server's language. */
  platform: string;
  /** What's played on a Twitch or Kick stream, or null. */
  game: string | null;
  /** The role the alert pings, or null. */
  roleId: string | null;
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
  /** The value as plain text, for one that's a mention in a message, like a name in place of the user's mention. */
  plain?: (values: PlaceholderValues, t: Translate) => string | null;
}

/**
 * Where a text is: in a message, or where Discord shows text as it is, without markdown, mentions or timestamps, like a button's label.
 * A link is plain too, with what's put in it made safe for a link.
 */
export type FillMode = 'text' | 'plain' | 'link';

const text = (value: Placeholder['value'], plain?: Placeholder['plain']): Placeholder => ({ kind: 'text', value, plain });
const date = (value: (values: PlaceholderValues) => number | null): Placeholder => ({ kind: 'date', value });
/** Roles as a list in the server's language, like @a, @b and @c. */
const roleList = (roleIds: string[], t: Translate) => new Intl.ListFormat(t('locale'), { type: 'conjunction' }).format(roleIds.map(roleMention));

const count = (value: (values: PlaceholderValues) => number | null): Placeholder => ({ kind: 'count', value });

/** Every placeholder, by its name in the order they're listed. Names are matched without minding case. */
export const PLACEHOLDERS = {
  user: text(
    ({ user }) => userMention(user.id),
    ({ user }) => user.name,
  ),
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

/** The ones about what a social alert posts, which only its messages have. */
export const ALERT_PLACEHOLDERS = {
  'alert.title': text(
    ({ alert }) => (alert ? escapeMarkdown(alert.title) : null),
    ({ alert }) => alert?.title ?? null,
  ),
  'alert.url': text(({ alert }) => alert?.url ?? null),
  'alert.author': text(
    ({ alert }) => (alert ? escapeMarkdown(alert.author) : null),
    ({ alert }) => alert?.author ?? null,
  ),
  'alert.thumbnail': text(({ alert }) => alert?.thumbnail ?? null),
  'alert.platform': text(({ alert }) => alert?.platform ?? null),
  'alert.game': text(
    ({ alert }) => (alert?.game ? escapeMarkdown(alert.game) : null),
    ({ alert }) => alert?.game ?? null,
  ),
  'alert.role': text(({ alert }) => (alert?.roleId ? roleMention(alert.roleId) : null)),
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
    [name]: text(
      (values) => (of(values) ? userMention(of(values)!.user.id) : null),
      (values) => of(values)?.user.name ?? null,
    ),
    [`${name}.name`]: text((values) => (of(values) ? escapeMarkdown(of(values)!.user.name) : null)),
    [`${name}.xp`]: count((values) => of(values)?.place.xp ?? null),
  };
};

/** The ones about a round of the leaderboard, which only the announcements of its winner have. */
export const WINNER_PLACEHOLDERS: Record<string, Placeholder> = {
  round: text(
    ({ winner }) => (winner ? escapeMarkdown(winner.round) : null),
    ({ winner }) => winner?.round ?? null,
  ),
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
    ['alert', ALERT_PLACEHOLDERS],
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
export const IMAGE_PLACEHOLDERS = ['{server.banner}', '{server.icon}', '{user.avatar}', '{alert.thumbnail}'] as const;

/** A placeholder like `{user.joinedAt:duration}`, with an optional style after a colon, or `\{` for a brace that isn't one. */
const PATTERN = /\\\{|\{([\w.]+)(?::(\w+))?\}/g;

/** How a date placeholder is written in a style. */
function formatDate(value: number, style: DateStyle, now: number, t: Translate): string {
  const discordStyle = DATE_STYLES[style];
  if (discordStyle === null) return formatLongDuration(Math.max(0, now - value), t);
  return time(Math.floor(value / 1000), discordStyle);
}

/** How long ago a time was, or how long until it, in words with its largest unit, like `3 months ago`. */
function formatRelative(value: number, now: number, t: Translate): string {
  const words = new Intl.RelativeTimeFormat(t('locale'), { numeric: 'auto' });
  const ms = value - now;
  const unit = DURATION_UNITS.find(([, length]) => Math.abs(ms) >= length);
  if (!unit) return words.format(0, 'second');
  return words.format(Math.trunc(ms / unit[1]), unit[0]);
}

/**
 * How a date placeholder is written as plain text, where Discord shows no timestamps. Its time is left out, as it's the same for everyone
 * rather than in each reader's own timezone, so the styles with a time can't be used.
 */
function formatPlainDate(value: number, style: DateStyle, now: number, t: Translate): string | null {
  if (style === 'duration') return formatLongDuration(Math.max(0, now - value), t);
  if (style === 'relative') return formatRelative(value, now, t);
  if (style === 'date' || style === 'dateLong')
    return new Date(value).toLocaleDateString(t('locale'), { dateStyle: style === 'date' ? 'short' : 'long', timeZone: 'UTC' });
  return null;
}

/** Discord's mentions and timestamps, which plain text can't show. */
const MENTION = /<(@[!&]?|#|t:)\d+/;
/** Markdown's backslashes, which plain text shows. */
const ESCAPE = /\\([^\sa-zA-Z0-9])/g;

/** A text placeholder's value as plain text, or null when it can only be a mention, like a role. */
function plainText(placeholder: Placeholder, values: PlaceholderValues, t: Translate): string | null {
  const value = placeholder.plain ? placeholder.plain(values, t) : placeholder.value(values, t);
  if (value === null) return '';
  const plain = String(value).replace(ESCAPE, '$1');
  return MENTION.test(plain) ? null : plain;
}

/** One placeholder filled in, or null if there's no such placeholder, it can't take that style, or can't be plain where it has to be. */
function fill(name: string, style: string | undefined, values: PlaceholderValues, t: Translate, plain = false): string | null {
  const placeholder = findPlaceholder(name, values);
  if (!placeholder) return null;
  const value = placeholder.value(values, t);

  switch (placeholder.kind) {
    case 'text':
      if (style !== undefined) return null;
      if (plain) return plainText(placeholder, values, t);
      return value === null ? '' : String(value);
    case 'date': {
      const dateStyle = style === undefined ? DEFAULT_DATE_STYLE : dateStyles.get(style.toLowerCase());
      if (!dateStyle) return null;
      if (typeof value !== 'number') return t('welcome.placeholders.unknown');
      return plain ? formatPlainDate(value, dateStyle, values.now, t) : formatDate(value, dateStyle, values.now, t);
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

/** Whether a placeholder is about the server or the time, so it says the same whoever a message is for. */
export const isServerPlaceholder = (name: string) => /^(server\b|memberCount|now)/.test(name);

/** Before a style in what a placeholder is filled with, for its plain text, like `plain:relative`, or `plain:` without a style. */
export const PLAIN = 'plain:';

/**
 * What a placeholder is filled with in each style it takes, by the style in lower case, and by '' without one. Then the same as plain text,
 * for a button's label or link, where it can be.
 */
export function filledStyles(name: string, values: PlaceholderValues, t: Translate): Record<string, string> {
  const styles = [undefined, ...dateStyles.keys(), ORDINAL];
  const filled = [
    ...styles.map((style) => [style ?? '', fill(name, style, values, t)] as const),
    ...styles.map((style) => [`${PLAIN}${style ?? ''}`, fill(name, style, values, t, true)] as const),
  ];
  return Object.fromEntries(filled.filter((entry): entry is [string, string] => entry[1] !== null));
}

/** A value put in a link: as it is when it's a link itself, like {server.vanity}, or else made safe for one, like a name with spaces. */
export const inLink = (value: string) => (isButtonLink(value) ? value : encodeURIComponent(value));

/**
 * Fill in the placeholders of a text. Ones that don't exist, or with a style they don't take, are left as they were typed,
 * so a mistake shows instead of vanishing, and are returned to warn about. So are ones that can only be a mention, in plain text.
 */
export function fillPlaceholders(text: string, values: PlaceholderValues, t: Translate, mode: FillMode = 'text'): { text: string; unknown: string[] } {
  const unknown = new Set<string>();
  const filled = text.replace(PATTERN, (match, name: string | undefined, style: string | undefined) => {
    if (name === undefined) return '{';
    const value = fill(name, style, values, t, mode !== 'text');
    if (value === null) unknown.add(match);
    else if (mode === 'link') return inLink(value);
    return value ?? match;
  });
  return { text: filled, unknown: [...unknown] };
}

/** What a placeholder is taken as, to check a link with some: a link when it's where the link starts, or else a word in it. */
const AS_LINK = 'https://discord.com';
const AS_WORD = 'x';

/**
 * Whether a button's link works once its placeholders are filled in: a link by itself, or one with placeholders in it, like
 * `https://example.com/{user.id}`, or that starts with one that's a link, like {server.vanity}. What it's filled with is only known once
 * it's posted, where a button whose link doesn't work then is left out.
 */
export function isLinkTemplate(url: string): boolean {
  let first = true;
  const example = url.replace(PATTERN, (_match, name: string | undefined, _style: string | undefined, offset: number) => {
    const atStart = first && offset === 0;
    first = false;
    if (name === undefined) return '{';
    return atStart ? AS_LINK : AS_WORD;
  });
  return isButtonLink(example);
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
