import { loadOrMake } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

import type { GuildSuggestions, Suggestion, SuggestionStatus } from 'generated/prisma/client';

export type { GuildSuggestions, Suggestion, SuggestionStatus };

/** How many voted for and against a suggestion. */
export interface SuggestionVotes {
  up: number;
  down: number;
}

/** What a vote did: added, switched to the other side, or taken back by voting the same again. */
export type VoteChange = 'added' | 'switched' | 'removed';

// Settings

export const getGuildSuggestions = async (guildId: string) => prisma.guildSuggestions.findUnique({ where: { guildId } });

/** The server's suggestion settings, made with no channel if there are none yet, so nothing can be suggested until one is picked. */
export async function getOrCreateGuildSuggestions(guildId: string) {
  await ensureGuild(guildId);
  return loadOrMake(() => prisma.guildSuggestions.upsert({ where: { guildId }, update: {}, create: { guildId } }));
}

export const updateGuildSuggestions = async (guildId: string, data: Partial<Omit<GuildSuggestions, 'guildId' | 'createdAt' | 'updatedAt'>>) =>
  prisma.guildSuggestions.update({ where: { guildId }, data });

/** Save all settings at once, unless they were changed since they were loaded. Whether they were saved. */
export const saveGuildSuggestions = async (guildId: string, data: Partial<Omit<GuildSuggestions, 'guildId' | 'createdAt' | 'updatedAt'>>, loadedAt: Date) =>
  (await prisma.guildSuggestions.updateMany({ where: { guildId, updatedAt: loadedAt }, data })).count > 0;

/** Remove the settings. Suggestions already posted stay, and can still be voted on and given a status. */
export const deleteGuildSuggestions = async (guildId: string) => prisma.guildSuggestions.deleteMany({ where: { guildId } });

/** Take a deleted role out of the staff roles. */
export async function removeSuggestionStaffRole(guildId: string, roleId: string) {
  const config = await prisma.guildSuggestions.findUnique({ where: { guildId }, select: { staffRoleIds: true } });
  if (!config?.staffRoleIds.includes(roleId)) return;
  await prisma.guildSuggestions.update({ where: { guildId }, data: { staffRoleIds: config.staffRoleIds.filter((id) => id !== roleId) } });
}

// Suggestions

/**
 * Save a new suggestion with the server's next number. The number and the suggestion are saved together, so a number is only taken by
 * a suggestion that exists, and two at once never get the same one.
 */
export async function createSuggestion(data: Pick<Suggestion, 'guildId' | 'authorId' | 'anonymous' | 'text' | 'channelId'>) {
  await ensureGuild(data.guildId);
  return prisma.$transaction(async (tx) => {
    const { suggestionCount } = await tx.guild.update({
      where: { guildId: data.guildId },
      data: { suggestionCount: { increment: 1 } },
      select: { suggestionCount: true },
    });
    return tx.suggestion.create({ data: { ...data, number: suggestionCount } });
  });
}

/** When someone made their suggestions on a server since a time, oldest first, to tell whether they reached the limit. */
export const getSuggestionTimesSince = async (guildId: string, authorId: string, since: Date) =>
  (
    await prisma.suggestion.findMany({ where: { guildId, authorId, createdAt: { gte: since } }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } })
  ).map((suggestion) => suggestion.createdAt);

export const getSuggestion = async (id: string) => prisma.suggestion.findUnique({ where: { id } });

export const getSuggestionByMessage = async (messageId: string) => prisma.suggestion.findUnique({ where: { messageId } });

export const updateSuggestion = async (id: string, data: Partial<Omit<Suggestion, 'id' | 'guildId' | 'number' | 'createdAt' | 'updatedAt'>>) =>
  prisma.suggestion.update({ where: { id }, data });

/** Delete a suggestion that couldn't be posted, with its votes. */
export const deleteSuggestion = async (id: string) => prisma.suggestion.deleteMany({ where: { id } });

/** Forget a suggestion whose post was deleted, with its votes. */
export const deleteSuggestionByMessage = async (messageId: string) => prisma.suggestion.deleteMany({ where: { messageId } });

/** Forget the suggestions whose posts were deleted at once, like with a purge. */
export const deleteSuggestionsByMessages = async (messageIds: string[]) => prisma.suggestion.deleteMany({ where: { messageId: { in: messageIds } } });

/** A server's suggestion, or null if it has none with that ID. */
export const getGuildSuggestion = async (guildId: string, id: string) => prisma.suggestion.findFirst({ where: { id, guildId } });

/** A page of a server's suggestions, newest first, all of them or the ones with a status, and how many there are. */
export async function listSuggestions(guildId: string, status: SuggestionStatus | null, skip: number, take: number) {
  const where = { guildId, ...(status && { status }) };
  const [suggestions, total] = await Promise.all([
    prisma.suggestion.findMany({ where, orderBy: { number: 'desc' }, skip, take }),
    prisma.suggestion.count({ where }),
  ]);
  return { suggestions, total };
}

/** How many suggestions a server has with each status. */
export async function countSuggestionsByStatus(guildId: string): Promise<Record<SuggestionStatus, number>> {
  const groups = await prisma.suggestion.groupBy({ by: ['status'], where: { guildId }, _count: { _all: true } });
  const count = (status: SuggestionStatus) => groups.find((group) => group.status === status)?._count._all ?? 0;
  return { pending: count('pending'), approved: count('approved'), planned: count('planned'), implemented: count('implemented'), denied: count('denied') };
}

/** A server's suggestions with a status, to delete them with their posts. */
export const getSuggestionsWithStatus = async (guildId: string, status: SuggestionStatus) => prisma.suggestion.findMany({ where: { guildId, status } });

/** Delete some of a server's suggestions with their votes, only ones of that server. How many were deleted. */
export const deleteSuggestions = async (guildId: string, ids: string[]) => (await prisma.suggestion.deleteMany({ where: { guildId, id: { in: ids } } })).count;

// Votes

/** How many voted for and against each of some suggestions, by their ID. One without votes has none on both sides. */
export async function countVotesOf(suggestionIds: string[]): Promise<Map<string, SuggestionVotes>> {
  const groups = await prisma.suggestionVote.groupBy({ by: ['suggestionId', 'up'], where: { suggestionId: { in: suggestionIds } }, _count: { _all: true } });
  const votes = new Map(suggestionIds.map((id) => [id, { up: 0, down: 0 }]));
  for (const group of groups) votes.get(group.suggestionId)![group.up ? 'up' : 'down'] = group._count._all;
  return votes;
}

/** How many voted for and against a suggestion. */
export async function countSuggestionVotes(suggestionId: string): Promise<SuggestionVotes> {
  const groups = await prisma.suggestionVote.groupBy({ by: ['up'], where: { suggestionId }, _count: { _all: true } });
  const count = (up: boolean) => groups.find((group) => group.up === up)?._count._all ?? 0;
  return { up: count(true), down: count(false) };
}

/**
 * Vote for or against a suggestion. Voting the same way again takes the vote back, and voting the other way switches it.
 * @returns What changed, and the new counts.
 */
export async function voteOnSuggestion(suggestionId: string, userId: string, up: boolean): Promise<{ change: VoteChange; votes: SuggestionVotes }> {
  const change = await prisma.$transaction(async (tx): Promise<VoteChange> => {
    const where = { suggestionId_userId: { suggestionId, userId } };
    const existing = await tx.suggestionVote.findUnique({ where });
    if (existing?.up === up) {
      await tx.suggestionVote.delete({ where });
      return 'removed';
    }
    await tx.suggestionVote.upsert({ where, create: { suggestionId, userId, up }, update: { up } });
    return existing ? 'switched' : 'added';
  });
  return { change, votes: await countSuggestionVotes(suggestionId) };
}

/** Who voted for, or who against a suggestion, each with when, in the order they voted. */
export const getSuggestionVoters = async (suggestionId: string, up: boolean) =>
  prisma.suggestionVote.findMany({ where: { suggestionId, up }, orderBy: { createdAt: 'asc' }, select: { userId: true, updatedAt: true } });

/** Give a suggestion a status, with who did and why, or set it back to pending, which forgets both. */
export const setSuggestionStatus = async (id: string, status: SuggestionStatus, reason: string | null, byId: string) =>
  updateSuggestion(
    id,
    status === 'pending' ? { status, reason: null, statusById: null, statusAt: null } : { status, reason, statusById: byId, statusAt: new Date() },
  );
