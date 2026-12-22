import type { Client } from 'discord.js';

import { ApiError } from 'api/error';
import { boardsOf, LEADERBOARD_PAGE_SIZE as PAGE_SIZE } from 'api/leaderboard';
import { describePerson, describePersonAcross } from 'api/people';
import { publicSummaryOf } from 'api/servers';
import type { GlobalBoard, GlobalLeaderboardAnswer, PublicCountingAnswer } from 'api/types';

import { getCounting } from 'database/counting';
import {
  getCountedTotals,
  getCounterPosition,
  getPublicCountings,
  getRunCount,
  getTopCounters,
  getTopCountersAcross,
  type PublicCounting,
} from 'database/countingStats';
import { getLeaderboardAddress, getLeaderboardAddresses } from 'database/guild';
import { getHiddenOnWebsite } from 'database/user';

import { accuracy } from 'utility/counting/rules';
import { clampPage, pageOfPosition } from 'utility/pagination';

const GLOBAL_BOARDS: GlobalBoard[] = ['highest', 'current', 'counted', 'members'];

/** What servers are ranked by, and since when they have it, as whoever got there first is ahead. */
const VALUES = {
  highest: (counting) => ({ value: counting.highestNumber, at: counting.highestNumberAt }),
  current: (counting) => ({ value: counting.lastNumber, at: counting.lastNumberAt }),
  counted: (counting) => ({ value: counting.counted, at: null }),
} satisfies Record<Exclude<GlobalBoard, 'members'>, (counting: RankedCounting) => { value: number; at: Date | null }>;

export type RankedCounting = PublicCounting & { counted: number };

/** Servers in their order on a board. Ones that have nothing there yet are left out. */
export function rankCountings<T extends RankedCounting>(countings: T[], board: Exclude<GlobalBoard, 'members'>) {
  return countings
    .map((counting) => ({ counting, ...VALUES[board](counting) }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value || (a.at?.getTime() ?? Infinity) - (b.at?.getTime() ?? Infinity) || (a.counting.guildId < b.counting.guildId ? -1 : 1));
}

/** The servers that are ranked: ones that want to be on the website, and that the bot is still on. */
async function getRankedCountings(client: Client): Promise<RankedCounting[]> {
  const countings = (await getPublicCountings()).filter(({ guildId }) => client.guilds.cache.get(guildId)?.available);
  const totals = await getCountedTotals(countings.map(({ guildId }) => guildId));
  return countings.map((counting) => ({ ...counting, counted: totals.get(counting.guildId) ?? 0 }));
}

/** The counting leaderboards across all servers: of the servers, or of everyone who counts on them. */
export async function getGlobalLeaderboard(
  client: Client,
  query: { board: string | null; page: string | null },
  viewerId: string | null,
): Promise<GlobalLeaderboardAnswer> {
  const board = GLOBAL_BOARDS.find((entry) => entry === query.board) ?? 'highest';
  const requested = Number(query.page ?? 1) - 1;
  const countings = await getRankedCountings(client);

  if (board !== 'members') {
    const ranked = rankCountings(countings, board);
    const { page, pages } = clampPage(requested, ranked.length, PAGE_SIZE);
    const shown = ranked.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    const addresses = await getLeaderboardAddresses(shown.map(({ counting }) => counting.guildId));
    const servers = shown.map(({ counting, value, at }, index) => ({
      rank: page * PAGE_SIZE + index + 1,
      value,
      at: at?.getTime() ?? null,
      lives: counting.maxLives,
      server: publicSummaryOf(client.guilds.cache.get(counting.guildId)!, addresses.get(counting.guildId)),
    }));
    return { board, page: page + 1, pages, total: ranked.length, servers, members: [] };
  }

  const guildIds = countings.map(({ guildId }) => guildId);
  const first = await getTopCountersAcross(guildIds, PAGE_SIZE, 0);
  const { page, pages } = clampPage(requested, first.total, PAGE_SIZE);
  const { counters } = page === 0 ? first : await getTopCountersAcross(guildIds, PAGE_SIZE, page * PAGE_SIZE);
  const hidden = await getHiddenOnWebsite(counters.map(({ userId }) => userId));
  const members = await Promise.all(
    counters.map(async ({ userId, counted, mistakes, servers }, index) => ({
      rank: page * PAGE_SIZE + index + 1,
      counted,
      accuracy: accuracy(counted, mistakes),
      isViewer: userId === viewerId,
      person: await describePersonAcross(client, servers, userId, hidden),
    })),
  );
  return { board, page: page + 1, pages, total: first.total, servers: [], members };
}

/** A server's counting game for the website, where everyone can see it, so only for servers that turned that on. */
export async function getPublicCounting(client: Client, guildId: string, requested: string | null, viewerId: string | null): Promise<PublicCountingAnswer> {
  const guild = client.guilds.cache.get(guildId);
  const counting = guild && (await getCounting(guildId));
  // The same answer for all of them, so it doesn't say which servers the bot is on
  if (!guild || !counting?.enabled || !counting.publicLeaderboard) throw new ApiError('notFound');
  if (!guild.available) throw new ApiError('unavailable');

  const [first, runs, ranked, position, boards, address] = await Promise.all([
    getTopCounters(guildId, PAGE_SIZE),
    getRunCount(guildId),
    getRankedCountings(client),
    viewerId ? getCounterPosition(guildId, viewerId) : null,
    boardsOf(guildId),
    getLeaderboardAddress(guildId),
  ]);
  const { page, pages } = clampPage(Number(requested ?? 1) - 1, first.total, PAGE_SIZE);
  const { counters } = page === 0 ? first : await getTopCounters(guildId, PAGE_SIZE, page * PAGE_SIZE);
  const hidden = await getHiddenOnWebsite([...counters.map(({ userId }) => userId), ...(viewerId ? [viewerId] : [])]);
  const place = rankCountings(ranked, 'highest').findIndex((entry) => entry.counting.guildId === guildId);

  return {
    server: publicSummaryOf(guild, address),
    boards,
    page: page + 1,
    pages,
    total: first.total,
    game: {
      current: counting.lastNumber,
      highest: counting.highestNumber,
      highestAt: counting.highestNumberAt?.getTime() ?? null,
      counted: ranked.find((entry) => entry.guildId === guildId)?.counted ?? 0,
      runs,
      lives: counting.maxLives === null ? null : { left: counting.livesLeft, max: counting.maxLives },
      globalRank: place === -1 ? null : place + 1,
    },
    viewer: viewerId && position ? { rank: position, page: pageOfPosition(position, PAGE_SIZE), isHidden: hidden.has(viewerId) } : null,
    entries: await Promise.all(
      counters.map(async ({ userId, counted, mistakes }, index) => ({
        rank: page * PAGE_SIZE + index + 1,
        counted,
        accuracy: accuracy(counted, mistakes),
        person: await describePerson(guild, userId, hidden),
      })),
    ),
  };
}
