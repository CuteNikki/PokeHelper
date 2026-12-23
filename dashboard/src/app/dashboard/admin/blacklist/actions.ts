'use server';

import type { BlacklistEndInput, BlacklistInput, BlacklistLiftInput, BlacklistReasonInput } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { askBot } from '@/lib/action';
import * as bot from '@/lib/bot';
import { ADMIN_PATH } from '@/lib/pages';

/** Change something. The list of servers can change with it, as the bot leaves one that's put on the blacklist. */
async function change<T>(run: (userId: string) => Promise<T>) {
  const result = await askBot(run);
  revalidatePath(ADMIN_PATH, 'layout');
  return result;
}

export const findEntries = async (query: bot.BlacklistQuery) => askBot((userId) => bot.fetchBlacklist(userId, query));
export const findEntry = async (id: string) => askBot((userId) => bot.fetchBlacklistEntry(userId, id));
export const createEntry = async (input: BlacklistInput) => change((userId) => bot.postBlacklistEntry(userId, input));
export const saveEntryReason = async (id: string, input: BlacklistReasonInput) => change((userId) => bot.putBlacklistReason(userId, id, input));
export const saveEntryEnd = async (id: string, input: BlacklistEndInput) => change((userId) => bot.putBlacklistEnd(userId, id, input));
export const liftEntry = async (id: string, input: BlacklistLiftInput) => change((userId) => bot.postBlacklistLift(userId, id, input));
export const denyAppeal = async (id: string, input: BlacklistReasonInput) => change((userId) => bot.postAppealDenial(userId, id, input));
export const deleteEntry = async (id: string) => change((userId) => bot.deleteBlacklistEntry(userId, id));
