import { createHash } from 'node:crypto';

import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { checkRoles } from 'api/checks';
import { asBoolean, asFields, asOneOf, asSnowflake, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { membersOf } from 'api/people';
import type { RoundAnswer, RoundCreateAnswer, RoundLength, RoundLimits, RoundsAnswer, RoundSettings } from 'api/types';

import { ensureGuild } from 'database/guild';
import { getOrCreateGuildLevelingConfiguration, getTopUsersByXP } from 'database/leveling';
import { countActiveMembers, listActiveMembers } from 'database/levelingActivity';
import { getPastRounds, getRound, getRounds, type RoundWithLast, updateRound } from 'database/levelingRounds';

import type { LevelingRound } from 'generated/prisma/client';
import { guildTranslate } from 'utility/i18next';
import { addRoundHere, removeRoundHere } from 'utility/leveling/manageRounds';
import { asRoundName, currentRound, isRoundLength, MAX_ROUND_LENGTH, MAX_ROUND_NAME, MAX_ROUNDS, ROUND_UNITS, roundName } from 'utility/leveling/rounds';

const LIMITS: RoundLimits = { rounds: MAX_ROUNDS, name: MAX_ROUND_NAME, length: MAX_ROUND_LENGTH };
/** How many places of the round going on its page shows, and how many that ended. */
const TOP_PLACES = 5;
const PAST_ROUNDS = 20;

/** A name and length as the page sends them. An empty name is the one by its length. */
function asNamedLength(sent: Record<string, unknown>): RoundLength & { name: string | null } {
  const { every } = sent;
  if (typeof every !== 'number') throw new ApiError('invalid');
  const length = { every, unit: asOneOf(ROUND_UNITS)(sent.unit) };
  if (!isRoundLength(length)) throw new ApiError('invalid');
  return { name: asRoundName(orNull(asText(MAX_ROUND_NAME))(sent.name) ?? ''), ...length };
}

const asRoundSettings = (value: unknown): RoundSettings => {
  const sent = asFields(value);
  return { ...asNamedLength(sent), roleId: orNull(asSnowflake)(sent.roleId), announce: asBoolean(sent.announce) };
};

const settingsOf = ({ name, every, unit, roleId, announce }: LevelingRound): RoundSettings => ({ name, every, unit, roleId, announce });
/** Only by what can be changed on the page, as it starts over by itself. */
const versionOf = (round: LevelingRound) =>
  createHash('sha256')
    .update(JSON.stringify(settingsOf(round)))
    .digest('hex');

async function loadConfiguration(guild: Guild) {
  await ensureGuild(guild.id);
  return getOrCreateGuildLevelingConfiguration(guild.id);
}

/** The server's round with that ID. */
async function load(guild: Guild, roundId: string): Promise<RoundWithLast> {
  const round = await getRound(roundId);
  if (round?.guildId !== guild.id) throw new ApiError('gone');
  return round;
}

export async function getRoundList({ guild }: Access): Promise<RoundsAnswer> {
  const { enabled } = await loadConfiguration(guild);
  const now = new Date();
  const rounds = await Promise.all(
    (await getRounds(guild.id)).map(async (round) => {
      const span = currentRound(round, now);
      const [first] = await getTopUsersByXP(guild.id, span, 1);
      const { id, name, every, unit } = round;
      return { id, name, every, unit, from: span.from.getTime(), to: span.to.getTime(), leaderId: first?.xp ? first.userId : null };
    }),
  );
  const people = await membersOf(
    guild,
    rounds.flatMap(({ leaderId }) => leaderId ?? []),
  );
  return {
    enabled,
    rounds: rounds.map(({ leaderId, ...round }) => ({ ...round, leader: people.find(({ id }) => id === leaderId)?.name ?? null })),
    limits: LIMITS,
  };
}

export async function createRoundHere({ guild }: Access, body: unknown): Promise<RoundCreateAnswer> {
  const settings = asNamedLength(asFields(body));
  await ensureGuild(guild.id);
  const round = await addRoundHere(guild, settings);
  if (!round) throw new ApiError('limit');
  return { id: round.id };
}

export async function getRoundPage({ guild }: Access, roundId: string): Promise<RoundAnswer> {
  const [{ enabled, winnersChannelId }, round, past] = await Promise.all([loadConfiguration(guild), load(guild, roundId), getPastRounds(roundId, PAST_ROUNDS)]);
  const { from, to } = currentRound(round, new Date());
  const span = { from: from.getTime(), to: to.getTime(), stretch: 'day' } as const;
  const active = await listActiveMembers(guild.id, span, 'xp', null, TOP_PLACES, 0);
  const top = active.filter(({ xp }) => xp > 0).map(({ userId, xp, messages, counted, voice }) => ({ userId, xp, messages, counted, voice }));
  return {
    id: round.id,
    shownName: roundName(round, guildTranslate(guild)),
    settings: settingsOf(round),
    version: versionOf(round),
    enabled,
    winnersChannelId,
    now: { from: span.from, to: span.to, members: await countActiveMembers(guild.id, span, null), top },
    past: past.map((result) => ({ from: result.from.getTime(), to: result.to.getTime(), winnerId: result.winnerId, xp: result.xp })),
    people: await membersOf(guild, [...top.map(({ userId }) => userId), ...past.flatMap(({ winnerId }) => winnerId ?? [])]),
    limits: LIMITS,
  };
}

export async function saveRoundPage(access: Access, roundId: string, body: unknown): Promise<RoundAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const settings = asRoundSettings(input.settings);
  const round = await load(guild, roundId);
  const only = (roleId: string | null) => (roleId === null ? [] : [roleId]);
  checkRoles(access, only(settings.roleId), only(round.roleId));
  if (!(await updateRound(round.id, settings, (saved) => versionOf(saved) === version))) throw new ApiError('outdated');
  return getRoundPage(access, round.id);
}

export async function removeRound({ guild }: Access, roundId: string): Promise<null> {
  await removeRoundHere(guild, await load(guild, roundId));
  return null;
}
