'use server';

import type { MyAppealInput } from 'bot/api';

import { askBot } from '@/lib/action';
import { fetchMyBlacklist, postMyAppeal } from '@/lib/bot';
import { getManagedServers } from '@/lib/servers';

/** The servers they manage come from Discord every time, never from the browser. */
const managedIds = async () => (await getManagedServers()).map((server) => server.id);

export const sendAppeal = async (input: MyAppealInput) => askBot(async (userId) => postMyAppeal(userId, await managedIds(), input));
export const findMyBlacklist = async () => askBot(async (userId) => fetchMyBlacklist(userId, await managedIds()));
