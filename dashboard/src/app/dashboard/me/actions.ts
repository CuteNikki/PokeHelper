'use server';

import type { MeAnswer, MyBirthday, MyReminderInput } from 'bot/api';
import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';

import { askBot } from '@/lib/action';
import {
  deleteMyAfk,
  deleteMyBirthday,
  deleteMyData as deleteData,
  deleteMyReminder,
  postMyReminder,
  putMyAfk,
  putMyBirthday,
  putMyFriendCodes,
  putMyReminder,
  putMyTimezone,
  putMyWebsite,
} from '@/lib/bot';
import { myServerIds } from '@/lib/me';
import { requireSession } from '@/lib/session';

/** Change something about whoever is logged in. The bot answers with all of it, as the pages show it again. */
async function changeMe(run: (userId: string, servers: string[]) => Promise<MeAnswer>) {
  const { token } = await requireSession();
  const servers = await myServerIds(token);
  const result = await askBot((userId) => run(userId, servers));
  revalidatePath('/dashboard/me', 'layout');
  return result;
}

export const saveTimezone = async (timezone: string) => changeMe((userId, servers) => putMyTimezone(userId, servers, timezone));
export const createReminder = async (input: MyReminderInput) => {
  const locale = await getLocale();
  return changeMe((userId, servers) => postMyReminder(userId, servers, input, locale));
};
export const saveReminder = async (id: string, input: MyReminderInput) => changeMe((userId, servers) => putMyReminder(userId, servers, id, input));
export const deleteReminder = async (id: string) => changeMe((userId, servers) => deleteMyReminder(userId, servers, id));
export const saveBirthday = async (input: MyBirthday) => changeMe((userId, servers) => putMyBirthday(userId, servers, input));
export const deleteBirthday = async () => changeMe((userId, servers) => deleteMyBirthday(userId, servers));
export const saveFriendCodes = async (input: MeAnswer['friendCodes']) => changeMe((userId, servers) => putMyFriendCodes(userId, servers, input));
export const goAway = async (reason: string | null) => changeMe((userId, servers) => putMyAfk(userId, servers, reason));
export const comeBack = async () => changeMe((userId, servers) => deleteMyAfk(userId, servers));
export const saveWebsite = async (hidden: boolean) => changeMe((userId, servers) => putMyWebsite(userId, servers, hidden));

export async function deleteMyData() {
  const result = await askBot(deleteData);
  revalidatePath('/dashboard/me', 'layout');
  return result;
}
