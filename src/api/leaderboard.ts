import type { Client, Guild } from 'discord.js';

import { ApiError } from 'api/error';
import { summaryOf } from 'api/servers';
import type { PublicLeaderboardAnswer } from 'api/types';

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

import { RecentCache } from 'utility/cache';
import { fetchMember } from 'utility/discord';
import { nextReset } from 'utility/leveling/rules';
import { clampPage, pageOfPosition } from 'utility/pagination';

const PERIODS: LevelPeriod[] = ['allTime', 'weekly', 'monthly'];
const PAGE_SIZE = 25;
const AVATAR_SIZE = 128;

interface Person {
  name: string;
  avatar: string;
}

/** Who members are, or null for those who left. Kept for a while, so opening the page over and over doesn't ask Discord each time. */
const people = new RecentCache<Person | null>(10_000, 5 * 60 * 1000);

const findPerson = (guild: Guild, userId: string): Promise<Person | null> =>
  people
    .get(`${guild.id}:${userId}`, async () => {
      const member = guild.members.cache.get(userId) ?? (await fetchMember(guild, userId));
      // Thrown, so it isn't kept as someone who left
      if (member === undefined) throw new Error(`Discord couldn't be asked about ${userId}`);
      return member && { name: member.displayName, avatar: member.displayAvatarURL({ extension: 'webp', size: AVATAR_SIZE }) };
    })
    .catch(() => null);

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
  const { page, pages } = clampPage(Number(query.page ?? 1) - 1, total, PAGE_SIZE);
  const [rows, position] = await Promise.all([
    getTopUsersByXP(guildId, period, PAGE_SIZE, page * PAGE_SIZE),
    viewerId ? getLeaderboardPosition(guildId, viewerId, period, 'desc') : null,
  ]);
  const hidden = await getHiddenOnWebsite([...rows.map(({ userId }) => userId), ...(viewerId ? [viewerId] : [])]);

  return {
    server: summaryOf(guild),
    period,
    page: page + 1,
    pages,
    total,
    resetsAt: period === 'allTime' ? null : nextReset(period, new Date()).getTime(),
    viewer: viewerId && position ? { rank: position, page: pageOfPosition(position, PAGE_SIZE), isHidden: hidden.has(viewerId) } : null,
    entries: await Promise.all(
      rows.map(async ({ userId, xp }, index) => ({
        rank: page * PAGE_SIZE + index + 1,
        xp,
        ...progressOf(xp),
        person: hidden.has(userId) ? ('hidden' as const) : ((await findPerson(guild, userId)) ?? ('left' as const)),
      })),
    ),
  };
}
