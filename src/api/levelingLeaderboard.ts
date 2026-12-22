import type { Client } from 'discord.js';

import { LEADERBOARD_PAGE_SIZE as PAGE_SIZE, PERIODS } from 'api/leaderboard';
import { describePersonAcross } from 'api/people';
import { publicSummaryOf } from 'api/servers';
import type { GlobalLevelingAnswer } from 'api/types';

import { getLeaderboardAddresses } from 'database/guild';
import { getPublicLevelingGuildIds, getTopGuildsByBaseXp, getTopUsersByBaseXp } from 'database/leveling';
import { getHiddenOnWebsite } from 'database/user';

import { nextReset } from 'utility/leveling/rules';
import { clampPage } from 'utility/pagination';

/**
 * The XP leaderboards across all servers that are on the website: of the servers, or of everyone who earned XP on them. They go by the XP before
 * multipliers, so a server can't get ahead by raising its own.
 */
export async function getGlobalLeveling(
  client: Client,
  query: { board: string | null; period: string | null; page: string | null },
  viewerId: string | null,
): Promise<GlobalLevelingAnswer> {
  const period = PERIODS.find((entry) => entry === query.period) ?? 'allTime';
  const board = query.board === 'members' ? 'members' : 'servers';
  const guildIds = (await getPublicLevelingGuildIds()).filter((guildId) => client.guilds.cache.get(guildId)?.available);
  const requested = Number(query.page ?? 1) - 1;
  const resetsAt = period === 'allTime' ? null : nextReset(period, new Date()).getTime();

  if (board === 'servers') {
    const ranked = await getTopGuildsByBaseXp(guildIds, period);
    const { page, pages } = clampPage(requested, ranked.length, PAGE_SIZE);
    const shown = ranked.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    const addresses = await getLeaderboardAddresses(shown.map(({ guildId }) => guildId));
    const servers = shown.map(({ guildId, xp, people }, index) => ({
      rank: page * PAGE_SIZE + index + 1,
      xp,
      people,
      server: publicSummaryOf(client.guilds.cache.get(guildId)!, addresses.get(guildId)),
    }));
    return { board, period, resetsAt, page: page + 1, pages, total: ranked.length, servers, members: [] };
  }

  const first = await getTopUsersByBaseXp(guildIds, period, PAGE_SIZE, 0);
  const { page, pages } = clampPage(requested, first.total, PAGE_SIZE);
  const { users } = page === 0 ? first : await getTopUsersByBaseXp(guildIds, period, PAGE_SIZE, page * PAGE_SIZE);
  const hidden = await getHiddenOnWebsite(users.map(({ userId }) => userId));
  const members = await Promise.all(
    users.map(async ({ userId, xp, servers }, index) => ({
      rank: page * PAGE_SIZE + index + 1,
      xp,
      servers: servers.length,
      isViewer: userId === viewerId,
      person: await describePersonAcross(client, servers, userId, hidden),
    })),
  );
  return { board, period, resetsAt, page: page + 1, pages, total: first.total, servers: [], members };
}
