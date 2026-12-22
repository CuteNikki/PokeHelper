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
  type ConfigurationWithRounds,
  getLeaderboardPosition,
  getLevelFromXP,
  getOrCreateGuildLevelingConfiguration,
  getTopUsersByXP,
  getUserLevelingData,
  getXPForLevel,
  saveLevelingMessages,
} from 'database/leveling';
import { getRounds } from 'database/levelingRounds';

import { findMember } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate, type Translate } from 'utility/i18next';
import {
  defaultLevelingContent,
  defaultLevelingLine,
  defaultLevelingLineMany,
  forLevelingKinds,
  LEVEL_UP,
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
import { roundKind, roundName, sortRounds } from 'utility/leveling/rounds';
import { blocksOf } from 'utility/messages/content';
import { mentionsToNames, mentionTargets, namesToMentions } from 'utility/welcome/mentions';
import { placeholderValues } from 'utility/welcome/message';
import { filledPlaceholders, isServerPlaceholder, type PlaceholderValues, rewardsLineValues } from 'utility/welcome/placeholders';

/** What the winner and those after them earned in the example of a round. */
const EXAMPLE_XP = [4200, 3650, 3100, 2500, 2150, 1600, 1250, 900, 650, 400] as const;

/** The level up's message and one for each round, by its ID. */
const messagesOf = ({ levelUpMessage, rounds }: Pick<ConfigurationWithRounds, 'levelUpMessage' | 'rounds'>): LevelingMessages => ({
  [LEVEL_UP]: levelingMessageOf(levelUpMessage, 'levelUp'),
  ...Object.fromEntries(sortRounds(rounds).map((round) => [round.id, levelingMessageOf(round.message, roundKind(round))])),
});

const versionOf = (config: ConfigurationWithRounds) =>
  createHash('sha256')
    .update(JSON.stringify(messagesOf(config)))
    .digest('hex');

async function load(guild: Guild) {
  await ensureGuild(guild.id);
  const config = await getOrCreateGuildLevelingConfiguration(guild.id);
  return { ...config, rounds: await getRounds(guild.id) };
}

/** Who fills the rest of the example where fewer members have XP than a ranking can have, with IDs nobody has. */
const TRAINERS = ['Red', 'Misty', 'Brock', 'Dawn', 'Cynthia', 'Lance', 'Iris', 'Leon', 'Nemona'].map((name, index) => ({ id: String(index + 1), name }));

/** Some members with XP besides whoever asks, for the example of a ranking. */
async function otherMembers(guild: Guild, userId: string) {
  const others = (await getTopUsersByXP(guild.id, 'allTime', MAX_PLACES)).filter((entry) => entry.userId !== userId).slice(0, MAX_PLACES - 1);
  const members = await Promise.all(others.map((entry) => findMember(guild, entry.userId)));
  return members.filter((member) => member !== null);
}

/** An example of a round that whoever asks won, with trainers where there aren't enough members for every place. */
async function exampleWinner(
  { guild, member }: Access,
  others: GuildMember[],
  round: { name: string; roleId: string | null },
  message: LevelingMessage,
): Promise<PlaceholderValues> {
  const rankingOf = (ids: string[]) => ids.map((userId, index) => ({ userId, xp: EXAMPLE_XP[index] ?? 0 }));
  const top = [{ userId: member.id, xp: EXAMPLE_XP[0] }, ...rankingOf([member.id, ...others.map(({ id }) => id)]).slice(1)] as const;
  const membersXp = EXAMPLE_XP.reduce((sum, xp) => sum + xp, 0);
  const values = await winnerValues(
    guild,
    round.name,
    { top: [...top], members: EXAMPLE_XP.length, membersXp, roleId: round.roleId },
    { ...message, places: MAX_PLACES },
  );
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
  if (kind !== 'levelUp') {
    // Only its kind is known, so it's the first round of it, whose name is the only thing the others' examples have different
    const round = config.rounds.find((entry) => roundKind(entry) === kind);
    const name = round ? roundName(round, guildTranslate(access.guild)) : '';
    return exampleWinner(access, [], { name, roleId: null }, levelingMessageOf(round?.message, kind));
  }
  const message = levelingMessageOf(config.levelUpMessage, kind);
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
  const [levelUpExample, ...winners] = await Promise.all([
    placeholderValues(member, []).then((values) => levelUpValues(values, levelUp, rank, messages[LEVEL_UP]!)),
    ...config.rounds.map((round) => exampleWinner(access, others, { name: roundName(round, t), roleId: round.roleId }, messages[round.id]!)),
  ]);
  const values: Record<string, PlaceholderValues> = {
    [LEVEL_UP]: levelUpExample,
    ...Object.fromEntries(config.rounds.map(({ id }, index) => [id, winners[index]!])),
  };
  const linesOf = ({ winner }: PlaceholderValues) => winner?.ranking ?? [rewardsLineValues(levelUpExample, levelUp.rewardRoleIds)];
  /** Something for each message, by what it goes by. */
  const forEach = <T>(from: Record<string, PlaceholderValues>, valueOf: (values: PlaceholderValues) => T) =>
    Object.fromEntries(Object.entries(from).map(([key, own]) => [key, valueOf(own)]));

  return {
    messages: Object.fromEntries(
      Object.entries(messages).map(([key, { content, places, line, lineMany }]) => [
        key,
        {
          content: mapTexts(content, mentionsToNames, guild),
          places,
          line: line && mentionsToNames(line, targets),
          lineMany: lineMany && mentionsToNames(lineMany, targets),
        },
      ]),
    ),
    rounds: config.rounds.map((round) => ({ id: round.id, name: round.name, every: round.every, unit: round.unit, kind: roundKind(round) })),
    version: versionOf(config),
    channels: {
      [LEVEL_UP]: { isOn: config.levelUpMessages, channelId: config.levelUpChannelId },
      ...Object.fromEntries(
        config.rounds.map(({ id, announce }) => [id, { isOn: announce && config.winnersChannelId !== null, channelId: config.winnersChannelId }]),
      ),
    },
    placeholders: forEach(values, (own) => filledPlaceholders(own, t)),
    lines: forEach(values, (own) => linesOf(own).map((line) => linePlaceholders(line, t))),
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
  const config = await load(access.guild);
  if (versionOf(config) !== version) throw new ApiError('outdated');

  const saved = messagesOf(config);
  const targets = mentionTargets(access.guild);
  const messages: LevelingMessages = {};
  for (const [key, before] of Object.entries(saved)) {
    const { content, line, lineMany, places } = asLevelingMessage(sent[key]);
    messages[key] = {
      places,
      content: await checkedSlotContent(access, content, before.content, DiscordLimits.messageTextLength),
      line: line && namesToMentions(line, targets),
      lineMany: lineMany && namesToMentions(lineMany, targets),
    };
  }
  if (!(await saveLevelingMessages(access.guild.id, messages, (current) => versionOf(current) === version))) throw new ApiError('outdated');
  return getLevelingMessages(access);
}
