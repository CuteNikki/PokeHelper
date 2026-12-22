import type { XpPeriod } from 'database/leveling';

import type { LevelingRound } from 'generated/prisma/client';
import type { Translate } from 'utility/i18next';
import { currentRound, findRound, roundKind, roundName } from 'utility/leveling/rounds';

/** A server's leaderboards: the all-time one, which goes by this name in buttons and addresses, and one for each round, by its ID. */
export const ALL_TIME = 'allTime';

/** What a leaderboard is about: a round, or null for all-time. */
export type Board = LevelingRound | null;

/** The leaderboard a button or an address means. One of a round that's gone is the all-time one. */
export const boardOf = (rounds: LevelingRound[], key: string): Board => findRound(rounds, key) ?? null;
export const boardKey = (board: Board) => board?.id ?? ALL_TIME;

/** The next one, from all-time through the rounds, the shortest first, and back to all-time. */
export const nextBoard = (rounds: LevelingRound[], board: Board): Board => rounds[rounds.findIndex((round) => round.id === board?.id) + 1] ?? null;

/** Which XP is on it. */
export const xpPeriodOf = (board: Board, now = new Date()): XpPeriod => (board ? currentRound(board, now) : 'allTime');

/** The button that switches to it. */
export const showBoardLabel = (board: Board, t: Translate) =>
  t(`leveling.leaderboard.showPeriod.${board ? roundKind(board) : 'allTime'}`, { round: board ? roundName(board, t) : '' });
