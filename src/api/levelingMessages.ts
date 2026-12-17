import { createHash } from 'node:crypto';

import type { Guild, GuildMember } from 'discord.js';

import type { Access } from 'api/access';
import { asFields, asSlotContentInput, asText, mapTexts, orNull } from 'api/content';
import { cardsAnswer } from 'api/cardsAnswer';
import { ApiError } from 'api/error';
import { checkedSlotContent } from 'api/slots';
import type { LevelingMessage, LevelingMessageKind, LevelingMessages, LevelingMessagesAnswer } from 'api/types';
import { customMessagesOf } from 'api/welcome';

import { ensureGuild } from 'database/guild';
import {
  getLeaderboardPosition,
  getLevelFromXP,
  getOrCreateGuildLevelingConfiguration,
  getTopUsersByXP,
  getUserLevelingData,
  getXPForLevel,
  saveLevelingMessages,
} from 'database/leveling';

import type { GuildLeveling } from 'generated/prisma/client';
import { findMember } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate, type Translate } from 'utility/i18next';
import {
  defaultLevelingContent,
  defaultLevelingLine,
  defaultLevelingLineMany,
  forLevelingKinds,
  LEVELING_MESSAGE_COLORS,
  LEVELING_MESSAGE_KINDS,
  LEVELING_TEXT_ID,
  levelingDefaultTexts,
  levelingMessageOf,
  type LevelUp,
  levelUpValues,
  MAX_LINE_LENGTH,
  MAX_PLACES,
  winnerValues,
} from 'utility/leveling/messages';
import { blocksOf } from 'utility/messages/content';
import { mentionsToNames, mentionTargets, namesToMentions } from 'utility/welcome/mentions';
import { placeholderValues } from 'utility/welcome/message';
import { filledPlaceholders, isServerPlaceholder, type PlaceholderValues, rewardsLineValues } from 'utility/welcome/placeholders';

/** What the winner and those after them earned in the example of a week or month. */
const EXAMPLE_XP = [4200, 3650, 3100, 2500, 2150, 1600, 1250, 900, 650, 400] as const;

const messagesOf = (config: GuildLeveling): LevelingMessages => forLevelingKinds((kind) => levelingMessageOf(config, kind));

const versionOf = (config: GuildLeveling) =>
  createHash('sha256')
    .update(JSON.stringify(messagesOf(config)))
    .digest('hex');

async function load(guild: Guild) {
  await ensureGuild(guild.id);
  return getOrCreateGuildLevelingConfiguration(guild.id);
}

/** Who fills the rest of the example where fewer members have XP than a ranking can have, with IDs nobody has. */
const TRAINERS = ['Red', 'Misty', 'Brock', 'Dawn', 'Cynthia', 'Lance', 'Iris', 'Leon', 'Nemona'].map((name, index) => ({ id: String(index + 1), name }));

/** Some members with XP besides whoever asks, for the example of a ranking. */
async function otherMembers(guild: Guild, userId: string) {
  const others = (await getTopUsersByXP(guild.id, 'allTime', MAX_PLACES)).filter((entry) => entry.userId !== userId).slice(0, MAX_PLACES - 1);
  const members = await Promise.all(others.map((entry) => findMember(guild, entry.userId)));
  return members.filter((member) => member !== null);
}

/** An example of a week or month that whoever asks won, with trainers where there aren't enough members for every place. */
async function exampleWinner({ guild, member }: Access, others: GuildMember[], roleId: string | null, message: LevelingMessage): Promise<PlaceholderValues> {
  const rankingOf = (ids: string[]) => ids.map((userId, index) => ({ userId, xp: EXAMPLE_XP[index] ?? 0 }));
  const top = [{ userId: member.id, xp: EXAMPLE_XP[0] }, ...rankingOf([member.id, ...others.map(({ id }) => id)]).slice(1)] as const;
  const membersXp = EXAMPLE_XP.reduce((sum, xp) => sum + xp, 0);
  const values = await winnerValues(guild, { top: [...top], members: EXAMPLE_XP.length, membersXp, roleId }, { ...message, places: MAX_PLACES });
  if (!values.winner) return values;

  const { ranking } = values.winner;
  const trainers = TRAINERS.slice(0, MAX_PLACES - ranking.length).map(({ id, name }, index) => {
    const position = ranking.length + index + 1;
    const xp = EXAMPLE_XP[position - 1] ?? 0;
    const user = { ...values.user, id, name, username: name.toLowerCase(), roleIds: [], level: getLevelFromXP(xp) };
    return { ...values, winner: undefined, user, place: { position, xp, totalXp: xp } };
  });
  return { ...values, winner: { ...values.winner, places: message.places, ranking: [...ranking, ...trainers] } };
}

/** A level up in the server as whoever asks would have it, with the first reward, or any role while there are none, so the example has one. */
async function exampleLevelUp(access: Access, rewards: { roleId: string; level: number }[], channelId: string): Promise<{ levelUp: LevelUp; rank: number }> {
  const { guild, member } = access;
  const reward = rewards.filter(({ roleId }) => guild.roles.cache.has(roleId)).sort((a, b) => a.level - b.level)[0];
  const roleId = reward?.roleId ?? guild.roles.cache.filter(({ id, managed }) => id !== guild.id && !managed).first()?.id;
  const [own, position] = await Promise.all([getUserLevelingData(guild.id, member.id), getLeaderboardPosition(guild.id, member.id, 'allTime', 'desc')]);
  const level = reward?.level ?? Math.max(1, getLevelFromXP(own?.xp ?? 0));
  return {
    levelUp: { level, oldLevel: level - 1, totalXp: getXPForLevel(level), channelId, rewardRoleIds: roleId ? [roleId] : [] },
    rank: position ?? 1,
  };
}

/** What a card of a message is filled with while it's designed: the same example as the message's, where whoever asks won or leveled up. */
export async function levelingCardValues(access: Access, kind: LevelingMessageKind): Promise<PlaceholderValues> {
  const config = await load(access.guild);
  const message = levelingMessageOf(config, kind);
  if (kind !== 'levelUp') return exampleWinner(access, [], null, message);
  const { levelUp, rank } = await exampleLevelUp(access, config.rewards, config.levelUpChannelId ?? access.guild.id);
  return levelUpValues(await placeholderValues(access.member, []), levelUp, rank, message);
}

/** The placeholders of a line that aren't the same in the whole message. */
const linePlaceholders = (values: PlaceholderValues, t: Translate) =>
  Object.fromEntries(Object.entries(filledPlaceholders(values, t)).filter(([name]) => !isServerPlaceholder(name)));

export async function getLevelingMessages(access: Access): Promise<LevelingMessagesAnswer> {
  const { guild, member } = access;
  const [config, customMessages, others] = await Promise.all([load(guild), customMessagesOf(guild), otherMembers(guild, member.id)]);
  const t = guildTranslate(guild);
  const messages = messagesOf(config);
  const targets = mentionTargets(guild);

  // Any channel does for the example, if they're announced where they happen
  const channelId = config.levelUpChannelId ?? targets.channels[0]?.id ?? guild.id;
  const { levelUp, rank } = await exampleLevelUp(access, config.rewards, channelId);
  const [levelUpExample, weekly, monthly] = await Promise.all([
    placeholderValues(member, []).then((values) => levelUpValues(values, levelUp, rank, messages.levelUp)),
    exampleWinner(access, others, config.weeklyReward, messages.weekly),
    exampleWinner(access, others, config.monthlyReward, messages.monthly),
  ]);
  const values = { levelUp: levelUpExample, weekly, monthly };
  const linesOf = (kind: LevelingMessageKind) => values[kind].winner?.ranking ?? [rewardsLineValues(levelUpExample, levelUp.rewardRoleIds)];

  return {
    messages: forLevelingKinds((kind) => ({
      content: mapTexts(messages[kind].content, mentionsToNames, guild),
      places: messages[kind].places,
      line: messages[kind].line && mentionsToNames(messages[kind].line, targets),
      lineMany: messages[kind].lineMany && mentionsToNames(messages[kind].lineMany, targets),
    })),
    version: versionOf(config),
    channels: {
      levelUp: { isOn: config.levelUpMessages, channelId: config.levelUpChannelId },
      weekly: { isOn: config.weeklyResetMessages && config.winnersChannelId !== null, channelId: config.winnersChannelId },
      monthly: { isOn: config.monthlyResetMessages && config.winnersChannelId !== null, channelId: config.winnersChannelId },
    },
    placeholders: forLevelingKinds((kind) => filledPlaceholders(values[kind], t)),
    lines: forLevelingKinds((kind) => linesOf(kind).map((line) => linePlaceholders(line, t))),
    cards: cardsAnswer(LEVELING_MESSAGE_KINDS, t),
    people: [...others.map(({ id, displayName }) => ({ id, name: displayName })), ...TRAINERS],
    customMessages,
    now: levelUpExample.now,
    defaults: forLevelingKinds((kind) => ({
      content: defaultLevelingContent(kind),
      texts: levelingDefaultTexts(kind, t),
      color: LEVELING_MESSAGE_COLORS[kind],
      line: defaultLevelingLine(kind, t),
      lineMany: defaultLevelingLineMany(kind, t),
    })),
    exampleRoles: levelUp.rewardRoleIds.length,
    limits: { line: MAX_LINE_LENGTH, places: MAX_PLACES },
  };
}

/** An empty line is the default one, as the message can leave it out altogether. */
const asLine = (value: unknown) => orNull(asText(MAX_LINE_LENGTH))(value)?.trim() || null;
function asPlaces(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_PLACES) throw new ApiError('invalid');
  return value;
}
const asContent = asSlotContentInput({ slots: [], defaultTexts: [LEVELING_TEXT_ID], hasMember: true, hasCards: true });

/** A message as the page sends it. Unlike those with slots, it could be empty. */
export function asLevelingMessage(value: unknown): LevelingMessage {
  const sent = asFields(value);
  const content = asContent(sent.content);
  if (blocksOf(content).length === 0) throw new ApiError('empty');
  return { content, line: asLine(sent.line), lineMany: asLine(sent.lineMany), places: asPlaces(sent.places) };
}

export async function saveLevelingMessagesHere(access: Access, body: unknown): Promise<LevelingMessagesAnswer> {
  const input = asFields(body);
  const version = asText(64)(input.version);
  const sent = asFields(input.messages);
  const messages = forLevelingKinds((kind) => asLevelingMessage(sent[kind]));
  const config = await load(access.guild);
  if (versionOf(config) !== version) throw new ApiError('outdated');

  for (const kind of LEVELING_MESSAGE_KINDS) {
    const { content, line, lineMany, places } = messages[kind];
    const targets = mentionTargets(access.guild);
    messages[kind] = {
      places,
      content: await checkedSlotContent(access, content, levelingMessageOf(config, kind).content, DiscordLimits.messageTextLength),
      line: line && namesToMentions(line, targets),
      lineMany: lineMany && namesToMentions(lineMany, targets),
    };
  }
  if (!(await saveLevelingMessages(access.guild.id, messages, (saved) => versionOf(saved) === version))) throw new ApiError('outdated');
  return getLevelingMessages(access);
}
