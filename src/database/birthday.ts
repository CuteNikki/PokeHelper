import { loadOrMake } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';
import { ensureUser } from 'database/user';

import type { BirthdayTask, BirthdayTaskKind, GuildBirthday, Prisma, UserBirthday } from 'generated/prisma/client';

export const getGuildBirthdayConfiguration = async (guildId: string) =>
  prisma.guildBirthday.findUnique({
    where: { guildId },
  });

/** Get a guild's birthday configuration, creating the default one, which has birthdays turned off, if there's none yet. */
export async function getOrCreateGuildBirthdayConfiguration(guildId: string) {
  await ensureGuild(guildId);
  return loadOrMake(() => prisma.guildBirthday.upsert({ where: { guildId }, update: {}, create: { guildId } }));
}

/** Save all settings at once, unless they were changed since they were loaded. Whether they were saved. */
export const saveGuildBirthday = async (guildId: string, data: Prisma.GuildBirthdayUpdateManyMutationInput, loadedAt: Date) =>
  (await prisma.guildBirthday.updateMany({ where: { guildId, updatedAt: loadedAt }, data })).count > 0;

export const updateGuildBirthdayConfiguration = async (guildId: string, query: Partial<Omit<GuildBirthday, 'guildId' | 'message'>>) =>
  prisma.guildBirthday.update({
    where: { guildId },
    data: query,
  });

// Nothing to delete, like when reset twice, is fine
export const deleteGuildBirthdayConfiguration = async (guildId: string) => prisma.guildBirthday.deleteMany({ where: { guildId } });

export const getUserBirthday = async (userId: string) =>
  prisma.userBirthday.findUnique({
    where: { userId },
  });

export const updateUserBirthday = async (userId: string, query: Partial<Omit<UserBirthday, 'userId'>>) =>
  prisma.userBirthday.update({
    where: { userId },
    data: query,
  });

// Nothing to delete is fine, like when it was deleted from another panel or with /privacy first
export const deleteUserBirthday = async (userId: string) => prisma.userBirthday.deleteMany({ where: { userId } });

/** Set someone's birthday, which also sets it up with the defaults if it's their first. */
export async function setUserBirthdayDate(userId: string, date: Date) {
  await ensureUser(userId);
  return prisma.userBirthday.upsert({ where: { userId }, create: { userId, date, showAge: false, announceInGuildsByDefault: true }, update: { date } });
}

/**
 * The birthday configurations of the servers that have birthdays turned on. Ones marked as left are included, as one the bot was added
 * back to while offline may still be marked right after starting.
 */
export const getActiveGuildBirthdays = async () => prisma.guildBirthday.findMany({ where: { enabled: true } });

/**
 * Note that a birthday is due in these servers, once a year. Marking it as done for the year and adding the tasks happen together, so
 * it's neither lost nor added twice, also when several processes notice it at once.
 */
export const addBirthdayTasks = async (userId: string, kind: BirthdayTaskKind, year: number, guildIds: string[]) =>
  prisma.$transaction(async (tx) => {
    const field = kind === 'role' ? 'roleYear' : 'announcedYear';
    const { count } = await tx.userBirthday.updateMany({
      where: { userId, OR: [{ [field]: null }, { [field]: { not: year } }] },
      data: { [field]: year, ...(kind === 'role' ? { roleActive: true } : {}) },
    });
    if (count === 0) return;
    // One left over from another year, like of a server the bot left, would be in the way
    await tx.birthdayTask.deleteMany({ where: { userId, kind } });
    await tx.birthdayTask.createMany({ data: guildIds.map((guildId) => ({ guildId, userId, kind, year })) });
  });

export const getBirthdayTasks = async () => prisma.birthdayTask.findMany({ include: { birthday: true }, orderBy: { createdAt: 'asc' } });

/** Delete a task, once it's done or can't be done anymore. Returns whether it was still there. */
export const deleteBirthdayTask = async ({ guildId, userId, kind }: Pick<BirthdayTask, 'guildId' | 'userId' | 'kind'>) =>
  (await prisma.birthdayTask.deleteMany({ where: { guildId, userId, kind } })).count > 0;

/** Note that a birthday's role is over, so it's taken away wherever it was given. */
export const endBirthdayRole = async (userId: string) => prisma.userBirthday.updateMany({ where: { userId }, data: { roleActive: false } });
