import type { Client, Guild } from 'discord.js';

import type { UsageKind } from 'generated/prisma/client';

import type { Access } from 'api/access';
import { requireDeveloper } from 'api/admin';
import { asOneOf } from 'api/content';
import { ApiError } from 'api/error';
import { peopleOf } from 'api/people';
import type {
  AdminUsageAnswer,
  InsightsAnswer,
  InsightsRange,
  PublicInsightsAnswer,
  PublicUsageAnswer,
  PublicUsageTotals,
  UsageRank,
  UsageStretch,
  UsageTotals,
} from 'api/types';

import { countByKind, countByMember, countByName, countByServer, countByStretch, firstUsageDay, type UsageTable } from 'database/usage';

import { DAY, HOUR, MINUTE } from 'utility/duration';
import { DIRECT_MESSAGES } from 'utility/usage';

const RANGES: InsightsRange[] = ['day', 'week', 'month', 'quarter', 'year'];

/** How each range is counted: by the hour while the hours are kept, then by the day. */
const RANGE_STRETCHES: Record<InsightsRange, { from: UsageTable; count: number }> = {
  day: { from: 'hour', count: 24 },
  week: { from: 'hour', count: 7 * 24 },
  month: { from: 'day', count: 30 },
  quarter: { from: 'day', count: 90 },
  year: { from: 'day', count: 365 },
};

/** How many of each list are shown. */
const TOP = 10;
/** How long the website's numbers are kept before they're counted again, as everyone sees the same. */
const PUBLIC_CACHE = MINUTE;

/** Which totals each kind adds to. */
const GROUPS: Record<UsageKind, keyof UsageTotals> = {
  command: 'commands',
  button: 'components',
  select: 'components',
  modal: 'components',
  message: 'messages',
  join: 'joins',
  leave: 'leaves',
};
const COMPONENT_KINDS: UsageKind[] = ['button', 'select', 'modal'];
const INTERACTION_KINDS: UsageKind[] = ['command', ...COMPONENT_KINDS];

const noTotals = (): UsageTotals => ({ commands: 0, components: 0, messages: 0, joins: 0, leaves: 0 });

function totalsOf(rows: { kind: UsageKind; count: number }[]) {
  const totals = noTotals();
  for (const { kind, count } of rows) totals[GROUPS[kind]] += count;
  return totals;
}

/** Where a range starts and ends, with the stretch that's going on as its last, and the range before it. */
function spanOf(range: InsightsRange, now: number) {
  const { from, count } = RANGE_STRETCHES[range];
  const length = from === 'hour' ? HOUR : DAY;
  const until = Math.floor(now / length) * length + length;
  const since = until - count * length;
  return { from, length, count, since: new Date(since), until: new Date(until), previousSince: new Date(since - count * length) };
}

/** What the server's insights and the admin's totals share: the stretches, the totals of the range and the one before it, and commands and features. */
async function describeRange(guildId: string | null, range: InsightsRange, now: number) {
  const { from, length, count, since, until, previousSince } = spanOf(range, now);
  const [stretchRows, previousRows, commands, features, first] = await Promise.all([
    countByStretch(from, guildId, since, until),
    countByKind(from, guildId, previousSince, since),
    countByName(from, guildId, ['command'], since, until, TOP),
    countByName(from, guildId, COMPONENT_KINDS, since, until, TOP, true),
    firstUsageDay(guildId),
  ]);

  // Every stretch is there, also the ones nothing happened in, so the chart has no gaps
  const stretches: UsageStretch[] = Array.from({ length: count }, (_, index) => ({ start: since.getTime() + index * length, ...noTotals() }));
  for (const { at, kind, count: times } of stretchRows) {
    const stretch = stretches[Math.round((at.getTime() - since.getTime()) / length)];
    if (stretch) stretch[GROUPS[kind]] += times;
  }
  const totals = noTotals();
  for (const stretch of stretches) for (const key of Object.keys(totals) as (keyof UsageTotals)[]) totals[key] += stretch[key];

  return {
    shared: {
      range,
      ranges: RANGES,
      stretch: from,
      stretches,
      totals,
      previous: totalsOf(previousRows),
      since: first?.getTime() ?? null,
      now,
      commands,
      features,
    },
    span: { from, since, until },
  };
}

const rangeOf = (value: string | null) => asOneOf(RANGES)(value ?? 'week');

/** A server's insights, for its managers. */
export async function getInsights({ guild }: Access, rangeParam: string | null): Promise<InsightsAnswer> {
  return describeServer(guild, rangeOf(rangeParam));
}

/** A server's insights, for the bot's developers on its admin page. */
export async function getAnyInsights(client: Client<true>, userId: string, guildId: string, rangeParam: string | null): Promise<InsightsAnswer> {
  await requireDeveloper(client, userId);
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new ApiError('notFound');
  return describeServer(guild, rangeOf(rangeParam));
}

async function describeServer(guild: Guild, range: InsightsRange): Promise<InsightsAnswer> {
  const { shared, span } = await describeRange(guild.id, range, Date.now());
  // Who used the bot is only counted by the day, so a range by the hour counts them from its first whole day, as counting the day it
  // starts in would count more than the range has
  const memberSince = new Date(Math.ceil(span.since.getTime() / DAY) * DAY);
  const [members, channels] = await Promise.all([
    countByMember(guild.id, memberSince, TOP),
    countByName(span.from, guild.id, ['message'], span.since, span.until, TOP),
  ]);
  return {
    ...shared,
    members,
    channels,
    people: await peopleOf(
      guild,
      members.map(({ name }) => name),
    ),
  };
}

/** Every server's usage together, with the servers that used the bot most, for its developers. */
export async function getAdminUsage(client: Client<true>, userId: string, rangeParam: string | null): Promise<AdminUsageAnswer> {
  await requireDeveloper(client, userId);
  const { shared, span } = await describeRange(null, rangeOf(rangeParam), Date.now());
  const servers: UsageRank[] = await countByServer(span.from, INTERACTION_KINDS, span.since, span.until, TOP);
  return {
    ...shared,
    servers: servers.map((server) => ({
      ...server,
      serverName: server.name === DIRECT_MESSAGES ? null : (client.guilds.cache.get(server.name)?.name ?? null),
    })),
  };
}

/** The bot's own command for its developers, which the website doesn't tell about. */
const DEVELOPER_COMMAND = 'dev';

/** Keeps an answer for a while, as everyone gets the same. One that failed is asked for again next time, rather than kept. */
function keep<Key, T>(make: (key: Key, now: number) => Promise<T>) {
  const kept = new Map<Key, { at: number; answer: Promise<T> }>();
  return (key: Key): Promise<T> => {
    const now = Date.now();
    const before = kept.get(key);
    if (before && now - before.at <= PUBLIC_CACHE) return before.answer;
    const answer = make(key, now);
    kept.set(key, { at: now, answer });
    answer.catch(() => {
      if (kept.get(key)?.answer === answer) kept.delete(key);
    });
    return answer;
  };
}

const publicUsage = keep(async (_: null, now: number): Promise<PublicUsageAnswer> => {
  const today = new Date(Math.floor(now / DAY) * DAY);
  const [rows, first] = await Promise.all([countByKind('day', null, new Date(0), new Date(today.getTime() + DAY)), firstUsageDay(null)]);
  const { commands, components } = totalsOf(rows);
  return { total: { commands, interactions: commands + components }, since: first?.getTime() ?? null };
});

/** How much the bot was used since it began counting, for the website, counted again at most once a minute. */
export const getPublicUsage = () => publicUsage(null);

const publicTotals = ({ commands, components }: PublicUsageTotals): PublicUsageTotals => ({ commands, components });
const isDeveloperCommand = (name: string) => name.split(' ')[0] === DEVELOPER_COMMAND;

const publicInsights = keep(async (range: InsightsRange, now: number): Promise<PublicInsightsAnswer> => {
  const [{ shared }, { total }] = await Promise.all([describeRange(null, range, now), getPublicUsage()]);
  return {
    ...shared,
    stretches: shared.stretches.map((stretch) => ({ start: stretch.start, ...publicTotals(stretch) })),
    totals: publicTotals(shared.totals),
    previous: publicTotals(shared.previous),
    commands: shared.commands.filter(({ name }) => !isDeveloperCommand(name)),
    features: shared.features.filter(({ name }) => !isDeveloperCommand(name)),
    allTime: { commands: total.commands, components: total.interactions - total.commands },
  };
});

/** How much the bot was used on every server together over a range, for the website, counted again at most once a minute. */
export const getPublicInsights = async (rangeParam: string | null) => publicInsights(rangeOf(rangeParam));
