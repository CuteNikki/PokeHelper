import { prisma } from 'database/index';

import { type LevelingRound, Prisma, type LevelingRoundResult } from 'generated/prisma/client';

import { MAX_ROUNDS, restartOf, type RoundLength, type Span, sortRounds, startOf } from 'utility/leveling/rounds';

/** With how the last one ended, if any did, for whoever has the winner's role from it. */
export type RoundWithLast = LevelingRound & { results: LevelingRoundResult[] };
const WITH_LAST = { results: { orderBy: { from: 'desc' }, take: 1 } } as const satisfies Prisma.LevelingRoundInclude;

/** A server's rounds, the shortest first. */
export const getRounds = async (guildId: string): Promise<RoundWithLast[]> =>
  sortRounds(await prisma.levelingRound.findMany({ where: { guildId }, include: WITH_LAST }));

export const getRound = async (id: string) => prisma.levelingRound.findUnique({ where: { id }, include: WITH_LAST });

/** The settings of every server where leveling is on, with its rounds, the shortest first. */
export const getActiveRounds = async () =>
  (await prisma.guildLeveling.findMany({ where: { enabled: true }, include: { rounds: { include: WITH_LAST } } })).map((config) => ({
    ...config,
    rounds: sortRounds(config.rounds),
  }));

/** What can be set about a round. */
export type RoundSettings = Pick<LevelingRound, 'name' | 'every' | 'unit' | 'roleId' | 'announce'>;

/** Keep changes to a server's rounds one after the other, like against two people adding the last one that fits. */
const lockRounds = (tx: Prisma.TransactionClient, guildId: string) => tx.$queryRaw`SELECT 1 FROM "GuildLeveling" WHERE "guildId" = ${guildId} FOR UPDATE`;

/** Add a round, which starts today, this week or this month, or null when the server has as many as it can. Its leveling settings have to exist. */
export const createRound = async (guildId: string, settings: RoundLength & Pick<LevelingRound, 'name'>) =>
  prisma.$transaction(async (tx) => {
    await lockRounds(tx, guildId);
    if ((await tx.levelingRound.count({ where: { guildId } })) >= MAX_ROUNDS) return null;
    return tx.levelingRound.create({ data: { guildId, ...settings, startedAt: startOf(settings.unit, new Date()) } });
  });

/**
 * Change a round. With another length, the one going on keeps what was earned in it, unless it would be over already, see {@link restartOf}.
 * @param isCurrent Whether the saved round is still the one that was loaded, for when that matters.
 * @returns The round, or null if it's gone or was changed.
 */
export const updateRound = async (id: string, changes: Partial<RoundSettings>, isCurrent: (round: LevelingRound) => boolean = () => true) =>
  prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "LevelingRound" WHERE "id" = ${id} FOR UPDATE`;
    const before = await tx.levelingRound.findUnique({ where: { id } });
    if (!before || !isCurrent(before)) return null;
    const after = { ...before, ...changes };
    const isResized = after.every !== before.every || after.unit !== before.unit;
    return tx.levelingRound.update({ where: { id }, data: { ...changes, ...(isResized && { startedAt: restartOf(after, new Date()) }) } });
  });

/** Nothing to delete, like when someone else did it first, is fine. */
export const deleteRound = async (id: string) => prisma.levelingRound.deleteMany({ where: { id } });

/**
 * Note how a round ended and start the next one, which starts from zero by itself, as it's other days.
 * @param next When the next one starts.
 * @returns How it ended, or null when it was changed in the meantime, like its length, so nothing was noted.
 */
export const endRound = async (
  round: Pick<LevelingRound, 'id' | 'startedAt'>,
  { from, to }: Span,
  next: Date,
  result: Pick<LevelingRoundResult, 'winnerId' | 'xp' | 'roleId'>,
) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.levelingRound.updateMany({ where: { id: round.id, startedAt: round.startedAt }, data: { startedAt: next } });
    if (count === 0) return null;
    // Again from the same day once its length was changed back and forth, which then says how that one ended
    const where = { roundId_from: { roundId: round.id, from } };
    return tx.levelingRoundResult.upsert({ where, update: { to, ...result }, create: { roundId: round.id, from, to, ...result } });
  });

/** How a round ended the last times, the newest first. */
export const getPastRounds = async (roundId: string, take: number) =>
  prisma.levelingRoundResult.findMany({ where: { roundId }, orderBy: { from: 'desc' }, take });
