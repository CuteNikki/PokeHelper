import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  escapeMarkdown,
  Guild,
  MessageFlags,
  userMention,
  type InteractionEditReplyOptions,
  type User,
} from 'discord.js';

import type { RoundKind } from 'api/types';

import { getLevelFromXP, getUserLevelingData, getUserRank, getXPForLevel } from 'database/leveling';
import { getRounds } from 'database/levelingRounds';

import { loadAvatar } from 'utility/canvas';
import { findMember } from 'utility/discord';
import { formatNumber } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { type Board, boardKey, boardOf, nextBoard, showBoardLabel, xpPeriodOf } from 'utility/leveling/boards';
import { parsePeriodCode, periodCode } from 'utility/leveling/leaderboardView';
import { renderRankCard, type LevelProgress } from 'utility/leveling/rankCard';
import { roundKind, roundName } from 'utility/leveling/rounds';
import { createResponse, imageWithDescription } from 'utility/response';

/** What a rank message shows: the card of one leaderboard, or all of them as text. */
export interface RankView {
  /** The leaderboard of the card, all-time or a round by what finds it, which the text keeps, so switching back shows the same one. */
  period: string;
  text: boolean;
}

/**
 * Custom IDs of the rank message's buttons are `rank:<user>:<a|round>:<i|t>`, with the view they lead to, so they work however old
 * the message is. Ones without the last part are from before the text button and lead to the card.
 */
export const RANK_CUSTOM_ID_PREFIX = 'rank:';

const rankCustomId = (userId: string, view: RankView) => `${RANK_CUSTOM_ID_PREFIX}${userId}:${periodCode(view.period)}:${view.text ? 't' : 'i'}`;

/** The user and view of a rank message's button, or null if it isn't one. */
export function parseRankCustomId(customId: string): { userId: string; view: RankView } | null {
  if (!customId.startsWith(RANK_CUSTOM_ID_PREFIX)) return null;
  const [userId, code, mode = 'i'] = customId.slice(RANK_CUSTOM_ID_PREFIX.length).split(':');
  const period = parsePeriodCode(code);
  if (!userId || !period || (mode !== 'i' && mode !== 't')) return null;
  return { userId, view: { period, text: mode === 't' } };
}

type Kind = RoundKind | 'allTime';
const kindOf = (board: Board): Kind => (board ? roundKind(board) : 'allTime');
/** What the card says it's about. */
const LABEL_KEYS = {
  allTime: 'leveling.rank.all',
  weekly: 'leveling.rank.weekly',
  monthly: 'leveling.rank.monthly',
  round: 'leveling.rank.round',
} as const satisfies Record<Kind, string>;
/** The plain text of the progress, for the card's alt text. */
const PLAIN_KEYS = {
  allTime: 'leveling.rank.text.allTimePlain',
  weekly: 'leveling.rank.text.weeklyPlain',
  monthly: 'leveling.rank.text.monthlyPlain',
  round: 'leveling.rank.text.roundPlain',
} as const satisfies Record<Kind, string>;

/** A member's level progress on a leaderboard, at the same place as there, where ties are ordered too. */
async function getProgress(guildId: string, userId: string, board: Board): Promise<LevelProgress & { xp: number }> {
  const period = xpPeriodOf(board);
  const [data, rank] = await Promise.all([getUserLevelingData(guildId, userId, period), getUserRank(guildId, userId, period)]);
  const xp = data?.xp ?? 0;
  const level = getLevelFromXP(xp);
  const currentLevelXP = getXPForLevel(level);
  return { xp, level, rank, xpIntoLevel: xp - currentLevelXP, xpRequired: getXPForLevel(level + 1) - currentLevelXP };
}

function progressValues(progress: LevelProgress & { xp: number }, t: Translate) {
  return {
    level: formatNumber(progress.level, t),
    rank: formatNumber(progress.rank, t),
    xpIntoLevel: formatNumber(progress.xpIntoLevel, t),
    xpRequired: formatNumber(progress.xpRequired, t),
    xp: formatNumber(progress.xp, t),
  };
}

function modeButton(userId: string, view: RankView, t: Translate) {
  return new ButtonBuilder()
    .setCustomId(rankCustomId(userId, { ...view, text: !view.text }))
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(view.text ? buttonIcon('image') : buttonIcon('file-text'))
    .setLabel(t(view.text ? 'leveling.leaderboard.showImage' : 'leveling.leaderboard.showText'));
}

/**
 * Someone's rank: the card of one leaderboard with buttons to the next one and to text, or all of them as text, like for screen readers,
 * with a button back to the card.
 */
export async function buildRank(guild: Guild, user: User, view: RankView, t: Translate): Promise<InteractionEditReplyOptions> {
  const rounds = await getRounds(guild.id);
  if (view.text) {
    const lines = await Promise.all(
      [null, ...rounds].map(async (board) => {
        const values = progressValues(await getProgress(guild.id, user.id, board), t);
        return t(`leveling.rank.text.${kindOf(board)}`, { ...values, round: board ? escapeMarkdown(roundName(board, t)) : '' });
      }),
    );
    const content = [t('leveling.rank.text.title', { user: userMention(user.id) }), ...lines].join('\n');
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(modeButton(user.id, view, t));
    const response = createResponse(content, 'info');
    // Without attachments, so the card is taken off when switching to text
    return { ...response, components: [...(response.components ?? []), row], attachments: [], allowedMentions: { parse: [] } };
  }

  const member = await findMember(guild, user.id);
  const displayName = member?.displayName || user.displayName || user.username;

  const board = boardOf(rounds, view.period);
  const round = board ? roundName(board, t) : '';

  const [progress, avatar] = await Promise.all([getProgress(guild.id, user.id, board), loadAvatar(user.displayAvatarURL({ extension: 'png', size: 256 }))]);
  const image = await renderRankCard({ displayName, username: user.username, avatar, label: t(LABEL_KEYS[kindOf(board)], { round }), progress }, t);
  const description = t('leveling.rank.altText', { user: displayName, progress: t(PLAIN_KEYS[kindOf(board)], { ...progressValues(progress, t), round }) });
  const { gallery, file } = imageWithDescription('rank-card.png', image, description);

  const next = nextBoard(rounds, board);
  const nextButton = new ButtonBuilder()
    .setCustomId(rankCustomId(user.id, { ...view, period: boardKey(next) }))
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(buttonIcon('calendar'))
    .setLabel(showBoardLabel(next, t));
  const buttons = [...(rounds.length > 0 ? [nextButton] : []), modeButton(user.id, { ...view, period: boardKey(board) }, t)];

  return {
    components: [gallery, new ActionRowBuilder<ButtonBuilder>().addComponents(buttons)],
    // Replacing the card switched from, if there is one
    attachments: [],
    files: [file],
    flags: [MessageFlags.IsComponentsV2],
    allowedMentions: { parse: [] },
  };
}
