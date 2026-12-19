import type { Prisma } from 'generated/prisma/client';

import { prisma } from 'database/index';

export interface NewChangeEntry {
  guildId: string;
  userId: string;
  source: string;
  area: string;
  action: string;
  item: string | null;
  fields: Prisma.InputJsonValue;
}

export const addChangeEntry = (entry: NewChangeEntry) => prisma.changeEntry.create({ data: entry });

export interface ChangeEntryFilter {
  area: string | null;
  userId: string | null;
}

/** A page of a server's history, newest first, with how many entries there are in all. */
export async function listChangeEntries(guildId: string, { area, userId }: ChangeEntryFilter, skip: number, take: number) {
  const where = { guildId, ...(area && { area }), ...(userId && { userId }) };
  const [entries, total] = await prisma.$transaction([
    prisma.changeEntry.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
    prisma.changeEntry.count({ where }),
  ]);
  return { entries, total };
}

/** The pages and people a server's history has entries for, for its filters. */
export async function changeEntryFacets(guildId: string) {
  const [areas, users] = await prisma.$transaction([
    prisma.changeEntry.groupBy({ by: ['area'], where: { guildId }, orderBy: { area: 'asc' } }),
    prisma.changeEntry.groupBy({ by: ['userId'], where: { guildId }, orderBy: { userId: 'asc' } }),
  ]);
  return { areas: areas.map((row) => row.area), userIds: users.map((row) => row.userId) };
}

/** Forget changes from before a time. */
export const forgetOldChanges = (before: Date) => prisma.changeEntry.deleteMany({ where: { createdAt: { lt: before } } });
