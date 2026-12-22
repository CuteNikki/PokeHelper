import { prisma } from 'database/index';

import type { Prisma, Reminder } from 'generated/prisma/client';

import { DiscordLimits } from 'utility/discordLimits';

/** The most reminders someone can have, as many as the select deleting them can list. */
export const MAX_REMINDERS = DiscordLimits.selectOptions;
/** The most characters a reminder's text can have. */
export const MAX_REMINDER_TEXT = 1000;

/** Someone's reminders, the next one first. */
export const getUserReminders = (userId: string) => prisma.reminder.findMany({ where: { userId }, orderBy: { dueAt: 'asc' } });

export const countUserReminders = (userId: string) => prisma.reminder.count({ where: { userId } });

/** Add a reminder, or return null if they already have the most there can be. */
export const createReminder = (data: Omit<Prisma.ReminderUncheckedCreateInput, 'id'>) =>
  prisma.$transaction(async (tx) => {
    // One at a time per user, so two at once can't both pass the count and go over the limit
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`reminders:${data.userId}`}))`;
    if ((await tx.reminder.count({ where: { userId: data.userId } })) >= MAX_REMINDERS) return null;
    await tx.user.createMany({ data: { userId: data.userId }, skipDuplicates: true });
    return tx.reminder.create({ data });
  });

/** Delete one of someone's reminders. Returns whether there was one, as it may have gone off or been deleted meanwhile. */
export const deleteUserReminder = async (userId: string, id: string) => (await prisma.reminder.deleteMany({ where: { id, userId } })).count > 0;

/** A reminder that has had no trouble being delivered, or is given a new start. */
const NOT_FAILING = { retries: 0, retryAt: null, failingSince: null };

/**
 * Change one of someone's reminders, which forgets about earlier trouble delivering it. Returns whether there was one, as it may have
 * gone off or been deleted meanwhile.
 */
export const updateUserReminder = async (userId: string, id: string, data: Prisma.ReminderUpdateManyMutationInput) =>
  (await prisma.reminder.updateMany({ where: { id, userId }, data: { ...data, ...NOT_FAILING } })).count > 0;

export const getReminder = (id: string) => prisma.reminder.findUnique({ where: { id } });

/** The reminders that are due, the oldest first, without those waiting to be tried again. */
export const getDueReminders = (now: Date) =>
  prisma.reminder.findMany({ where: { dueAt: { lte: now }, OR: [{ retryAt: null }, { retryAt: { lte: now } }] }, orderBy: { dueAt: 'asc' } });

/** Move a repeating reminder from when it's due to its next time. Returns whether it did, as it may have been deleted or moved on meanwhile. */
export const rescheduleReminder = async (id: string, from: Date, to: Date) =>
  (await prisma.reminder.updateMany({ where: { id, dueAt: from }, data: { dueAt: to, retries: 0, retryAt: null } })).count > 0;

/** Delete a reminder. Returns whether it was still there. */
export const deleteReminder = async (id: string) => (await prisma.reminder.deleteMany({ where: { id } })).count > 0;

/**
 * Put a reminder that was moved on or deleted before sending it back to when it was due, to try it again later. A repeating one that was
 * changed or deleted meanwhile is left alone.
 * @param next The time a repeating one was moved on to.
 */
export async function retryReminder(reminder: Reminder, next: Date | null, retryAt: Date) {
  const retry = { retries: reminder.retries + 1, retryAt };
  if (next) await prisma.reminder.updateMany({ where: { id: reminder.id, dueAt: next }, data: { dueAt: reminder.dueAt, ...retry } });
  else await prisma.reminder.create({ data: { ...reminder, ...retry } });
}

/** Note since when a repeating reminder can't be delivered, or with null that one arrived. */
export const setReminderFailing = (id: string, failingSince: Date | null) => prisma.reminder.updateMany({ where: { id }, data: { failingSince } });

/** The timezone someone's reminders are in, or null if they haven't picked one. */
export const getReminderTimezone = async (userId: string) =>
  (await prisma.user.findUnique({ where: { userId }, select: { reminderTimezone: true } }))?.reminderTimezone ?? null;

export const setReminderTimezone = (userId: string, reminderTimezone: string) =>
  prisma.user.upsert({ where: { userId }, update: { reminderTimezone }, create: { userId, reminderTimezone } });
