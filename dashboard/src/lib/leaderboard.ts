import type { GlobalBoard, GlobalLevelingAnswer, PublicBoard, PublicServerSummary } from 'bot/api';

type Period = GlobalLevelingAnswer['period'];

/** How the leaderboards of all servers are named in the address. All time is the one without a name. */
export const PERIODS: Period[] = ['allTime', 'weekly', 'monthly'];
/** What servers and members are ranked by across all servers. The first one is without a name in the address. */
export const GLOBAL_BOARDS: GlobalBoard[] = ['highest', 'current', 'counted', 'members'];
type LevelingBoard = GlobalLevelingAnswer['board'];
/** The same for XP. */
export const LEVELING_BOARDS: LevelingBoard[] = ['servers', 'members'];

export const GLOBAL_PATH = '/leaderboard';
export const GLOBAL_LEVELING_PATH = `${GLOBAL_PATH}/leveling`;
/** What a server is called in the address of its leaderboards: the short name it picked, or its ID. */
export const addressOf = ({ id, address }: Pick<PublicServerSummary, 'id' | 'address'>) => address ?? id;
export const leaderboardPath = (address: string) => `${GLOBAL_PATH}/${address}`;
export const countingPath = (address: string) => `${leaderboardPath(address)}/counting`;

/** What's typed as a short address, with only what one can have. A - at the end stays, as more may follow. */
export const typedAddress = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-/, '');
/** The short address that was typed, the way the bot takes it. */
export const asAddress = (text: string) => typedAddress(text).replace(/-$/, '');

/** Where each of a server's leaderboards is. */
export const BOARD_PATHS: Record<PublicBoard, (address: string) => string> = { leveling: leaderboardPath, counting: countingPath };

/** An address with only what isn't the default in it. */
function withQuery(path: string, page: number, choice: Record<string, string> = {}) {
  const query = new URLSearchParams({ ...choice, ...(page > 1 && { page: String(page) }) }).toString();
  return `${path}${query && `?${query}`}`;
}

/** A server's leaderboard of all time, or of a round by what it goes by in the address. */
export const leaderboardHref = (address: string, { period, page = 1 }: { period?: string; page?: number } = {}) =>
  withQuery(leaderboardPath(address), page, period ? { period } : {});
export const countingHref = (address: string, page = 1) => withQuery(countingPath(address), page);
export const globalHref = (board: GlobalBoard, page = 1) => withQuery(GLOBAL_PATH, page, board === GLOBAL_BOARDS[0] ? {} : { board });
export const globalLevelingHref = ({ board, period, page = 1 }: { board: LevelingBoard; period: Period; page?: number }) =>
  withQuery(GLOBAL_LEVELING_PATH, page, { ...(board !== LEVELING_BOARDS[0] && { board }), ...(period !== 'allTime' && { period }) });

/** One of the things an address asks for, or null if it's there several times or not at all. */
export const single = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null);
