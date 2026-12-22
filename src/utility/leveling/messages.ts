import type { Guild, GuildMember, User } from 'discord.js';

import type { LevelingMessage, LevelingMessageKind, LevelingMessages, RoundInfo, SlotContent } from 'api/types';

import {
  getGuildLevelingConfiguration,
  getLeaderboardPosition,
  getLevelFromXP,
  getUserLevelingData,
  getXPForLevel,
  saveLevelingMessages,
} from 'database/leveling';
import { getRounds } from 'database/levelingRounds';

import type { GuildLeveling, LevelingRound } from 'generated/prisma/client';
import { customEmojiId } from 'utility/emoji';
import { drawCards, hasCards, postableIn } from 'utility/cards/message';
import { getTranslate, type Translate } from 'utility/i18next';
import { roundKind, roundName } from 'utility/leveling/rounds';
import { isEmptyContent, withoutSlots } from 'utility/messages/content';
import { asSlotContent, buildSlotMessage, hasButtonEmoji, inBox, textOf, withoutButtonEmoji } from 'utility/messages/slots';
import type { ResponsePayload } from 'utility/response';
import { ThemeColors } from 'utility/theme';
import { fillContent, pictureFrom } from 'utility/welcome/content';
import { placeholderValues, placeholderValuesOf } from 'utility/welcome/message';
import { defaultRankingLine, defaultRewardsLine, type PlaceholderValues } from 'utility/welcome/placeholders';

/**
 * The announcements of leveling, which the dashboard can change all of: one for level ups and one for the winner of each round. They need no
 * parts of the bot's own: what they're about is in placeholders.
 */

export const LEVELING_MESSAGE_KINDS = ['levelUp', 'weekly', 'monthly', 'round'] as const satisfies readonly LevelingMessageKind[];

/** What the level up's message goes by, next to the rounds' IDs. */
export const LEVEL_UP = 'levelUp';

/** What the buttons of these messages have in their custom IDs in place of a custom message's ID, for a round followed by its ID. */
const LEVEL_UP_ID = 'level-up';
const ROUND_ID = 'level-round-';
/** The same on announcements from when there were only a weekly and a monthly winner. */
const OLD_IDS: Record<string, string> = { 'level-weekly': 'weekly', 'level-monthly': 'monthly' };
const messageIdOf = (key: string) => (key === LEVEL_UP ? LEVEL_UP_ID : `${ROUND_ID}${key}`);
/** Which announcement a button is on: the level up's, or a round's by what finds it, or null when it's on something else. */
export function levelingMessageKey(messageId: string): string | null {
  if (messageId === LEVEL_UP_ID) return LEVEL_UP;
  return messageId.startsWith(ROUND_ID) ? messageId.slice(ROUND_ID.length) : (OLD_IDS[messageId] ?? null);
}

/** The color of each kind's boxes while none is set. */
export const LEVELING_MESSAGE_COLORS: Record<LevelingMessageKind, number> = {
  levelUp: ThemeColors.success,
  weekly: ThemeColors.warning,
  monthly: ThemeColors.warning,
  round: ThemeColors.warning,
};

/** The only text of the default messages, which is in the server's language while it's null. */
export const LEVELING_TEXT_ID = 'text';

/** The message while it wasn't changed: a box with the default text, which has the member's avatar beside it for a level up. */
export function defaultLevelingContent(kind: LevelingMessageKind): SlotContent {
  const text = textOf(LEVELING_TEXT_ID);
  return inBox([kind === 'levelUp' ? { ...text, accessory: { type: 'picture', picture: pictureFrom('thumbnail', '{user.avatar}') } } : text]);
}

const defaultTextOf = (kind: LevelingMessageKind, t: Translate) =>
  kind === 'levelUp'
    ? `${t('leveling.levelUp.body', { user: '{user}', level: '{level}' })}\n{level.rewards}`
    : `${t(`leveling.${kind}Reset.message`, { round: '{round}', winner: '{winner}', xp: '{winner.xp}' })}\n{ranking}`;

/** What the text that wasn't changed says, by its ID. */
export const levelingDefaultTexts = (kind: LevelingMessageKind, t: Translate): Record<string, string> => ({ [LEVELING_TEXT_ID]: defaultTextOf(kind, t) });

/** A message from how it's stored: the parts of its content, with the line next to them. Null is the default one. */
export function levelingMessageOf(stored: unknown, kind: LevelingMessageKind): LevelingMessage {
  const { line, lineMany, places } = (stored ?? {}) as { line?: unknown; lineMany?: unknown; places?: unknown };
  return {
    content: asSlotContent(stored, [], () => defaultLevelingContent(kind)),
    line: typeof line === 'string' ? line : null,
    lineMany: typeof lineMany === 'string' ? lineMany : null,
    places: typeof places === 'number' ? places : DEFAULT_PLACES,
  };
}

/** How many places a ranking can have, and has until that's changed. */
export const MAX_PLACES = 10;
const DEFAULT_PLACES = 5;
/** How many places have placeholders of their own, like {third}. */
const NAMED_PLACES = 3;

/** How long the line about rewards or of a ranking can be, so a whole ranking leaves room for the message. */
export const MAX_LINE_LENGTH = 200;
/** What the line is while it wasn't changed, with one role for a level up. */
export const defaultLevelingLine = (kind: LevelingMessageKind, t: Translate) => (kind === 'levelUp' ? defaultRewardsLine(1, t) : defaultRankingLine(t));
/** How many roles the default line with several is shown for, which only matters to languages with more than one plural. */
const SEVERAL_ROLES = 2;
/** What the line with several roles is while it wasn't changed. A ranking has the same line either way. */
export const defaultLevelingLineMany = (kind: LevelingMessageKind, t: Translate) =>
  kind === 'levelUp' ? defaultRewardsLine(SEVERAL_ROLES, t) : defaultLevelingLine(kind, t);

/** Something for each of the messages. */
export const forLevelingKinds = <T>(valueOf: (kind: LevelingMessageKind) => T): Record<LevelingMessageKind, T> => ({
  levelUp: valueOf('levelUp'),
  weekly: valueOf('weekly'),
  monthly: valueOf('monthly'),
  round: valueOf('round'),
});

/**
 * Build a message for someone, in the server's language, with its cards drawn. Pinging is left to whoever sends it.
 * @param key What its buttons find it by: the level up's, or the round's ID.
 * @param user Who it's about, whose banner a card can have, or null when Discord doesn't know them.
 */
export async function buildLevelingMessage(
  key: string,
  kind: LevelingMessageKind,
  content: SlotContent,
  values: PlaceholderValues,
  t: Translate,
  user: User | null,
): Promise<ResponsePayload> {
  const texts = levelingDefaultTexts(kind, t);
  const fill = (from: SlotContent) => withoutSlots(fillContent(from, (id) => texts[id] ?? '', values, t).content);
  const filled = fill(content);
  // One that only had placeholders without a value would be empty, which Discord refuses
  const shown = isEmptyContent(filled) ? fill(defaultLevelingContent(kind)) : filled;
  const drawn = await drawCards(shown, values, t, user);
  return buildSlotMessage(messageIdOf(key), drawn.content, texts, {}, LEVELING_MESSAGE_COLORS[kind], drawn.files);
}

export interface LevelUp {
  level: number;
  oldLevel: number;
  totalXp: number;
  /** Where it happened, which may not be where it's announced. */
  channelId: string;
  /** The reward roles that were given for it. */
  rewardRoleIds: string[];
}

/** What the placeholders say about a level up. */
export const levelUpValues = (
  values: PlaceholderValues,
  { level, oldLevel, totalXp, channelId, rewardRoleIds }: LevelUp,
  rank: number | null,
  { line, lineMany }: Pick<LevelingMessage, 'line' | 'lineMany'>,
): PlaceholderValues => ({
  ...values,
  user: { ...values.user, level },
  levelUp: {
    oldLevel,
    totalXp,
    missingXp: Math.max(0, getXPForLevel(level + 1) - totalXp),
    rank,
    channelId,
    rewardRoleIds,
    // The one that fits how many roles came with it
    line: rewardRoleIds.length > 1 ? lineMany : line,
  },
});

/** The announcement of a level up in a channel. Only the member is pinged. */
export async function buildLevelUpMessage(
  member: GuildMember,
  { levelUpMessage }: Pick<GuildLeveling, 'levelUpMessage'>,
  levelUp: LevelUp,
  t: Translate,
  postChannelId: string,
): Promise<ResponsePayload> {
  const message = levelingMessageOf(levelUpMessage, 'levelUp');
  const { line, lineMany } = message;
  const content = postableIn(member.guild, postChannelId, message.content);
  // Their place is only looked up when it's asked for, as everyone on the leaderboard is counted for it
  const needsRank = JSON.stringify([content, line, lineMany]).toLowerCase().includes('{level.rank');
  const rank = needsRank ? await getLeaderboardPosition(member.guild.id, member.id, 'allTime', 'desc') : null;
  // Nothing else to look up, as the level is the one that was just reached
  const values = levelUpValues(await placeholderValues(member, []), levelUp, rank, message);
  return { ...(await buildLevelingMessage(LEVEL_UP, 'levelUp', content, values, t, member.user)), allowedMentions: { users: [member.id] } };
}

/** Who earned the most XP in a round, the winner first. At most as many as a ranking can have. */
export interface WinnerRanking {
  top: [RankingEntry, ...RankingEntry[]];
  /** How many earned any XP, and how much together. */
  members: number;
  membersXp: number;
  /** The role the winner got. */
  roleId: string | null;
}
interface RankingEntry {
  userId: string;
  xp: number;
}

/** What the placeholders say about a round. Anyone in the ranking may have left the server. */
export async function winnerValues(
  guild: Guild,
  round: string,
  { top, members, membersXp, roleId }: WinnerRanking,
  { line, places }: LevelingMessage,
): Promise<PlaceholderValues> {
  const valuesOf = async ({ userId, xp }: RankingEntry, index: number) => {
    const [values, data] = await Promise.all([placeholderValuesOf(guild, userId, []), getUserLevelingData(guild.id, userId)]);
    const totalXp = data?.xp ?? xp;
    return { ...values, user: { ...values.user, level: getLevelFromXP(totalXp) }, place: { position: index + 1, xp, totalXp } };
  };
  const ranking = await Promise.all(top.slice(0, Math.max(places, NAMED_PLACES)).map(valuesOf));
  const { place, ...winner } = ranking[0]!;
  return { ...winner, winner: { round, xp: place.xp, totalXp: place.totalXp, roleId, ranking, members, membersXp, line, places } };
}

/** The announcement of who won a round in a channel. It pings nobody. */
export async function buildWinnerMessage(
  guild: Guild,
  round: LevelingRound,
  ranking: WinnerRanking,
  t: Translate,
  postChannelId: string,
): Promise<ResponsePayload> {
  const kind = roundKind(round);
  const message = levelingMessageOf(round.message, kind);
  const content = postableIn(guild, postChannelId, message.content);
  const values = await winnerValues(guild, roundName(round, t), ranking, message);
  // Only a card asks for the winner, who may have left
  const user = hasCards(content) ? await guild.client.users.fetch(values.user.id).catch(() => null) : null;
  return { ...(await buildLevelingMessage(round.id, kind, content, values, t, user)), allowedMentions: { users: [] } };
}

const HISTORY_LANGUAGES = { en: getTranslate('en-US'), de: getTranslate('de') };
/** What a part of a round's announcement is called in the server's history, in both languages of the dashboard. */
export function roundMessageLabel(round: RoundInfo, part: string) {
  const label = (t: Translate) => t(`leveling.rounds.messageParts.${part === 'places' || part === 'line' ? part : 'content'}`, { round: roundName(round, t) });
  return { en: label(HISTORY_LANGUAGES.en), de: label(HISTORY_LANGUAGES.de) };
}

/** Take a deleted emoji off the buttons of the announcements, which Discord wouldn't take with it anymore. */
export async function handleDeletedLevelingEmoji(guildId: string, emojiId: string) {
  const isDeleted = (emoji: string) => customEmojiId(emoji) === emojiId;
  const [config, rounds] = await Promise.all([getGuildLevelingConfiguration(guildId), getRounds(guildId)]);
  if (!config) return;
  const messages = {
    [LEVEL_UP]: levelingMessageOf(config.levelUpMessage, 'levelUp'),
    ...Object.fromEntries(rounds.map((round) => [round.id, levelingMessageOf(round.message, roundKind(round))])),
  };
  const changes: LevelingMessages = {};
  for (const [key, message] of Object.entries(messages)) {
    if (hasButtonEmoji(message.content, isDeleted)) changes[key] = { ...message, content: withoutButtonEmoji(message.content, isDeleted) };
  }
  if (Object.keys(changes).length > 0) await saveLevelingMessages(guildId, changes, () => true);
}
