import type { Client } from 'discord.js';

import { ApiError } from 'api/error';
import { describePerson } from 'api/people';
import { publicSummaryOf } from 'api/servers';
import type { PublicBoard, PublicLeaderboardAnswer } from 'api/types';

import { getCounting } from 'database/counting';
import { getLeaderboardAddress } from 'database/guild';
import {
  getGuildLevelingConfiguration,
  getLeaderboardPosition,
  getLevelFromXP,
  getTopUsersByXP,
  getTotalUsersWithXP,
  getXPForLevel,
  type LevelPeriod,
} from 'database/leveling';
import { getHiddenOnWebsite } from 'database/user';

import { nextReset } from 'utility/leveling/rules';
import { clampPage, pageOfPosition } from 'utility/pagination';

export const PERIODS: LevelPeriod[] = ['allTime', 'weekly', 'monthly'];
export const LEADERBOARD_PAGE_SIZE = 25;

/** Which of a server's leaderboards are on the website. */
export async function boardsOf(guildId: string): Promise<PublicBoard[]> {
  const [leveling, counting] = await Promise.all([getGuildLevelingConfiguration(guildId), getCounting(guildId)]);
  return [
    ...(leveling?.enabled && leveling.publicLeaderboard ? ['leveling' as const] : []),
    ...(counting?.enabled && counting.publicLeaderboard ? ['counting' as const] : []),
  ];
}

/** Where an amount of XP is: the level, and how far it is to the next one, from 0 to 1. */
export function progressOf(xp: number) {
  const level = getLevelFromXP(xp);
  const start = getXPForLevel(level);
  return { level, progress: (xp - start) / (getXPForLevel(level + 1) - start) };
}

/**
 * A server's leaderboard for the website, where everyone can see it, so only for servers that turned that on. People who hid themselves or left
 * the server keep their place, but nothing says who they are.
 * @param viewerId Who's looking, if they're logged in, to show them where they are.
 */
export async function getPublicLeaderboard(
  client: Client,
  guildId: string,
  query: { period: string | null; page: string | null },
  viewerId: string | null,
): Promise<PublicLeaderboardAnswer> {
  const guild = client.guilds.cache.get(guildId);
  const config = guild && (await getGuildLevelingConfiguration(guildId));
  // The same answer for all of them, so it doesn't say which servers the bot is on
  if (!guild || !config?.enabled || !config.publicLeaderboard) throw new ApiError('notFound');
  if (!guild.available) throw new ApiError('unavailable');

  const period = PERIODS.find((entry) => entry === query.period) ?? 'allTime';
  const total = await getTotalUsersWithXP(guildId, period);
  const { page, pages } = clampPage(Number(query.page ?? 1) - 1, total, LEADERBOARD_PAGE_SIZE);
  const [rows, position, address] = await Promise.all([
    getTopUsersByXP(guildId, period, LEADERBOARD_PAGE_SIZE, page * LEADERBOARD_PAGE_SIZE),
    viewerId ? getLeaderboardPosition(guildId, viewerId, period, 'desc') : null,
    getLeaderboardAddress(guildId),
  ]);
  const hidden = await getHiddenOnWebsite([...rows.map(({ userId }) => userId), ...(viewerId ? [viewerId] : [])]);

  return {
    server: publicSummaryOf(guild, address),
    boards: await boardsOf(guildId),
    period,
    page: page + 1,
    pages,
    total,
    resetsAt: period === 'allTime' ? null : nextReset(period, new Date()).getTime(),
    viewer: viewerId && position ? { rank: position, page: pageOfPosition(position, LEADERBOARD_PAGE_SIZE), isHidden: hidden.has(viewerId) } : null,
    entries: await Promise.all(
      rows.map(async ({ userId, xp }, index) => ({
        rank: page * LEADERBOARD_PAGE_SIZE + index + 1,
        xp,
        ...progressOf(xp),
        person: await describePerson(guild, userId, hidden),
      })),
    ),
  };
}
