import type { PublicLeaderboardAnswer } from 'bot/api';

type Period = PublicLeaderboardAnswer['period'];

/** How the leaderboards are named in the address. All time is the one without a name. */
export const PERIODS: Period[] = ['allTime', 'weekly', 'monthly'];

export const leaderboardPath = (serverId: string) => `/leaderboard/${serverId}`;

/** The address of a page of a leaderboard, with only what isn't the default in it. */
export function leaderboardHref(serverId: string, { period = 'allTime', page = 1 }: { period?: Period; page?: number } = {}) {
  const query = new URLSearchParams({ ...(period !== 'allTime' && { period }), ...(page > 1 && { page: String(page) }) }).toString();
  return `${leaderboardPath(serverId)}${query && `?${query}`}`;
}
