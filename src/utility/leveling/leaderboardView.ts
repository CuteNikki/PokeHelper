import { ALL_TIME } from 'utility/leveling/boards';
import { parseSortOrder } from 'utility/pagination';

/** What a leaderboard message shows. */
export interface LeaderboardView {
  page: number;
  sortOrder: 'asc' | 'desc';
  /** Which leaderboard: all-time, or a round by what finds it. */
  period: string;
  /** Shown as text instead of an image. */
  text: boolean;
}

/** What a leaderboard button or select does. `mode` switches between image and text, `period` cycles all-time and the rounds. */
export type LeaderboardAction = 'first' | 'prev' | 'goto' | 'next' | 'last' | 'sort' | 'me' | 'mode' | 'period';

/**
 * Custom IDs of the leaderboard's buttons and select are `lb:<action>:<page>:<sort>:<a|round>:<i|t>`, with the view they lead to,
 * so they work however old the message is. The page is checked against the pages that exist when it's shown.
 */
export const LEADERBOARD_CUSTOM_ID_PREFIX = 'lb:';
/** Custom IDs of the popup asking for a page are this, followed by the view it was opened from. */
export const LEADERBOARD_PAGE_MODAL_PREFIX = 'lb-page:';

const ACTIONS: LeaderboardAction[] = ['first', 'prev', 'goto', 'next', 'last', 'sort', 'me', 'mode', 'period'];

/** How some leaderboards are written in custom IDs. Rounds go by their ID, or by a letter on messages from when there were only two. */
const PERIOD_CODES: Record<string, string> = { a: ALL_TIME, w: 'weekly', m: 'monthly' };
const ROUND_ID = /^[\w-]{16,40}$/;

/** A leaderboard as it's written in a custom ID. */
export const periodCode = (period: string) => Object.keys(PERIOD_CODES).find((code) => PERIOD_CODES[code] === period) ?? period;
/** The leaderboard written as a code in a custom ID, or undefined if it isn't one. */
export const parsePeriodCode = (code: string | undefined) => (code && (PERIOD_CODES[code] ?? (ROUND_ID.test(code) ? code : undefined))) || undefined;

const encodeView = (view: LeaderboardView) => `${view.page}:${view.sortOrder}:${periodCode(view.period)}:${view.text ? 't' : 'i'}`;

/** The custom ID of a leaderboard button or select. */
export const leaderboardCustomId = (action: LeaderboardAction, view: LeaderboardView) => `${LEADERBOARD_CUSTOM_ID_PREFIX}${action}:${encodeView(view)}`;

/** The custom ID of the popup asking for a page, opened from a leaderboard showing the view. */
export const leaderboardPageModalId = (view: LeaderboardView) => `${LEADERBOARD_PAGE_MODAL_PREFIX}${encodeView(view)}`;

function decodeView([page, sortOrder, scope, mode]: string[]): LeaderboardView | null {
  const pageNumber = Number(page);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) return null;
  const period = parsePeriodCode(scope);
  if (!period || (mode !== 'i' && mode !== 't')) return null;
  return { page: pageNumber, sortOrder: parseSortOrder(sortOrder), period, text: mode === 't' };
}

/** The action and view of a leaderboard button or select, or null if it isn't one. */
export function parseLeaderboardCustomId(customId: string): { action: LeaderboardAction; view: LeaderboardView } | null {
  if (!customId.startsWith(LEADERBOARD_CUSTOM_ID_PREFIX)) return null;
  const [action, ...rest] = customId.slice(LEADERBOARD_CUSTOM_ID_PREFIX.length).split(':');
  const view = decodeView(rest);
  if (!view || !ACTIONS.includes(action as LeaderboardAction)) return null;
  return { action: action as LeaderboardAction, view };
}

/** The view a page popup was opened from, or null if it isn't one. */
export function parseLeaderboardPageModalId(customId: string): LeaderboardView | null {
  if (!customId.startsWith(LEADERBOARD_PAGE_MODAL_PREFIX)) return null;
  return decodeView(customId.slice(LEADERBOARD_PAGE_MODAL_PREFIX.length).split(':'));
}
