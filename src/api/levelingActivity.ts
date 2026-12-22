import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { asOneOf, asSnowflake } from 'api/content';
import { ApiError } from 'api/error';
import { membersOf, searchPeople } from 'api/people';
import type {
  ActivityAnswer,
  ActivityRange,
  ActivityResults,
  ActivitySort,
  ActivityTime,
  ActivityTotals,
  MemberActivityAnswer,
  MessageResult,
  VoiceResult,
} from 'api/types';

import {
  type ActivityCounts,
  countActiveMembers,
  countActivity,
  countMessageResults,
  listActiveMembers,
  listMessages,
  listVoice,
  trackingStart,
} from 'database/levelingActivity';

import { DAY } from 'utility/duration';
import { ACTIVITY_RANGES, type ActivitySpan, joinStretches, spanOfDays, spanOfRange, startsOf } from 'utility/leveling/activity';
import { TRACKING_KEPT } from 'utility/leveling/tracking';
import { clampPage } from 'utility/pagination';

const RANGES = Object.keys(ACTIVITY_RANGES) as ActivityRange[];
const SORTS: ActivitySort[] = ['xp', 'messages', 'counted', 'voice'];
const RESULTS: MessageResult[] = ['counted', 'cooldown', 'channel', 'role'];

/** How many members, messages or stretches in voice a page of each list shows. */
const PAGE_SIZE = 20;
const MAX_SEARCH = 100;

const totalsOf = ({ messages, counted, voice, xp }: ActivityCounts): ActivityTotals => ({ messages, counted, voice, xp });
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The time that's asked about: one of the ranges up to now, or from one day through another. The last 3 days unless it says. */
function readTime(query: URLSearchParams, now: number): { range: ActivityRange | null; span: ActivitySpan } {
  const [first, last] = [query.get('from'), query.get('to')];
  if (first === null || last === null) {
    const range = asOneOf(RANGES)(query.get('range') ?? 'threeDays');
    return { range, span: spanOfRange(range, now) };
  }
  const span = spanOfDays(first, last, now);
  if (!span) throw new ApiError('invalid');
  return { range: null, span };
}

/** What everyone did over a time, or someone, and what became of their messages. */
async function describeTime(guildId: string, query: URLSearchParams, userId: string | null) {
  const now = Date.now();
  const { range, span } = readTime(query, now);
  const [rows, singles, start] = await Promise.all([
    countActivity(guildId, span, userId),
    countMessageResults(guildId, span, userId),
    trackingStart(guildId, userId),
  ]);

  const byTime = new Map(rows.map((row) => [row.at.getTime(), row]));
  const sum = (count: keyof ActivityCounts) => rows.reduce((total, row) => total + row[count], 0);
  const messages = sum('messages');
  const [counted, cooldown] = [sum('counted'), sum('cooldown')];
  const [channel, role] = [singles.channel ?? 0, singles.role ?? 0];
  const results: ActivityResults = { counted, cooldown, channel, role, ignored: Math.max(0, messages - counted - cooldown - channel - role) };

  const time: ActivityTime = {
    range,
    ranges: RANGES,
    first: isoDay(span.from),
    last: isoDay(span.to - 1),
    today: isoDay(now),
    isUpToNow: span.to > now,
    stretch: span.stretch,
    // Every stretch is there, also the ones nothing happened in, so the chart has no gaps
    stretches: startsOf(span).map((at) => ({ start: at, ...totalsOf(byTime.get(at) ?? { messages: 0, counted: 0, cooldown: 0, voice: 0, xp: 0 }) })),
    totals: { messages, counted, voice: sum('voice'), xp: sum('xp') },
    results,
    since: start.since,
    hasEarlierXp: start.hasEarlierXp,
  };
  return { span, time };
}

/** What members of a server did over a time, for its managers, and who did the most. */
export async function getActivity({ guild }: Access, query: URLSearchParams): Promise<ActivityAnswer> {
  const sort = asOneOf(SORTS)(query.get('sort') ?? 'xp');
  const search = (query.get('search') ?? '').trim().slice(0, MAX_SEARCH);
  const { span, time } = await describeTime(guild.id, query, null);
  const userIds = await searchPeople(guild, search);
  const total = userIds?.length === 0 ? 0 : await countActiveMembers(guild.id, span, userIds);
  const { page, pages } = clampPage(Number(query.get('page') ?? 1) - 1, total, PAGE_SIZE);
  const members = total > 0 ? await listActiveMembers(guild.id, span, sort, userIds, PAGE_SIZE, page * PAGE_SIZE) : [];
  return {
    ...time,
    sort,
    search,
    members: members.map(({ userId, rank, ...counts }) => ({ userId, rank, ...totalsOf(counts) })),
    total,
    page: page + 1,
    pages,
    people: await membersOf(
      guild,
      members.map(({ userId }) => userId),
    ),
  };
}

/** The names of channels and threads, leaving out the ones that are gone. */
async function channelsOf(guild: Guild, ids: string[]) {
  const found = await Promise.all(
    [...new Set(ids)].map(async (id) => {
      // An archived thread is only known by Discord
      const channel = guild.channels.cache.get(id) ?? (await guild.channels.fetch(id).catch(() => null));
      return channel && { id, name: channel.name };
    }),
  );
  return found.filter((channel) => channel !== null);
}

/** What someone did over a time, for the server's managers, down to each message and stretch in voice while they're kept. */
export async function getMemberActivity({ guild }: Access, memberId: string, query: URLSearchParams): Promise<MemberActivityAnswer> {
  const userId = asSnowflake(memberId);
  const filter = query.get('result');
  const result = filter ? asOneOf(RESULTS)(filter) : null;
  const { span, time } = await describeTime(guild.id, query, userId);
  const [[own], ranked, singles, voice] = await Promise.all([
    listActiveMembers(guild.id, span, 'xp', [userId], 1, 0),
    countActiveMembers(guild.id, span, null),
    countMessageResults(guild.id, span, userId),
    listVoice(guild.id, span, userId),
  ]);

  const counts = Object.fromEntries(RESULTS.map((each) => [each, singles[each] ?? 0])) as Record<MessageResult, number>;
  const total = result ? counts[result] : RESULTS.reduce((sum, each) => sum + counts[each], 0);
  const messagePage = clampPage(Number(query.get('page') ?? 1) - 1, total, PAGE_SIZE);
  const messages = total > 0 ? await listMessages(guild.id, span, userId, result, PAGE_SIZE, messagePage.page * PAGE_SIZE) : [];

  const stretches = joinStretches(voice.map(({ from, to, ...stretch }) => ({ ...stretch, from: from.getTime(), to: to.getTime() }))).reverse();
  const voicePage = clampPage(Number(query.get('voicePage') ?? 1) - 1, stretches.length, PAGE_SIZE);
  const shownVoice = stretches.slice(voicePage.page * PAGE_SIZE, (voicePage.page + 1) * PAGE_SIZE);

  const [people, channels] = await Promise.all([
    membersOf(guild, [userId]),
    channelsOf(
      guild,
      [...messages, ...shownVoice].map(({ channelId }) => channelId),
    ),
  ]);
  return {
    ...time,
    userId,
    person: people[0] ?? null,
    rank: own?.rank ?? null,
    ranked,
    messages: {
      list: messages.map(({ messageId, channelId, sentAt, result: became, xp }) => ({
        messageId,
        channelId,
        sentAt: sentAt.getTime(),
        result: became as MessageResult,
        xp,
      })),
      result,
      counts,
      total,
      page: messagePage.page + 1,
      pages: messagePage.pages,
    },
    voice: {
      list: shownVoice.map(({ channelId, from, to, minutes, result: became, xp }) => ({
        channelId,
        from,
        to,
        minutes,
        result: became as VoiceResult,
        xp,
      })),
      total: stretches.length,
      page: voicePage.page + 1,
      pages: voicePage.pages,
    },
    channels,
    keptDays: TRACKING_KEPT / DAY,
  };
}
