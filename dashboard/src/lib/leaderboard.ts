import type { GlobalBoard, GlobalLevelingAnswer, PublicBoard, PublicLeaderboardAnswer } from 'bot/api';

type Period = PublicLeaderboardAnswer['period'];

/** How the leaderboards are named in the address. All time is the one without a name. */
export const PERIODS: Period[] = ['allTime', 'weekly', 'monthly'];
/** What servers and members are ranked by across all servers. The first one is without a name in the address. */
export const GLOBAL_BOARDS: GlobalBoard[] = ['highest', 'current', 'counted', 'members'];
type LevelingBoard = GlobalLevelingAnswer['board'];
/** The same for XP. */
export const LEVELING_BOARDS: LevelingBoard[] = ['servers', 'members'];

export const GLOBAL_PATH = '/leaderboard';
export const GLOBAL_LEVELING_PATH = `${GLOBAL_PATH}/leveling`;
export const leaderboardPath = (serverId: string) => `${GLOBAL_PATH}/${serverId}`;
export const countingPath = (serverId: string) => `${leaderboardPath(serverId)}/counting`;

/** Where each of a server's leaderboards is. */
export const BOARD_PATHS: Record<PublicBoard, (serverId: string) => string> = { leveling: leaderboardPath, counting: countingPath };

/** An address with only what isn't the default in it. */
function withQuery(path: string, page: number, choice: Record<string, string> = {}) {
  const query = new URLSearchParams({ ...choice, ...(page > 1 && { page: String(page) }) }).toString();
  return `${path}${query && `?${query}`}`;
}

export const leaderboardHref = (serverId: string, { period = 'allTime', page = 1 }: { period?: Period; page?: number } = {}) =>
  withQuery(leaderboardPath(serverId), page, period === 'allTime' ? {} : { period });
export const countingHref = (serverId: string, page = 1) => withQuery(countingPath(serverId), page);
export const globalHref = (board: GlobalBoard, page = 1) => withQuery(GLOBAL_PATH, page, board === GLOBAL_BOARDS[0] ? {} : { board });
export const globalLevelingHref = ({ board, period, page = 1 }: { board: LevelingBoard; period: Period; page?: number }) =>
  withQuery(GLOBAL_LEVELING_PATH, page, { ...(board !== LEVELING_BOARDS[0] && { board }), ...(period !== 'allTime' && { period }) });

/** One of the things an address asks for, or null if it's there several times or not at all. */
export const single = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null);
