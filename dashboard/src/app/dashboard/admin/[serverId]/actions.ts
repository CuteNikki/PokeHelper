'use server';

import { askBot } from '@/lib/action';
import { fetchAdminMembers } from '@/lib/bot';

/** More of a server's members, or the ones a search finds, which the bot only shows its developers. */
export const findMembers = async (serverId: string, options: { query?: string; after?: string }) =>
  askBot((userId) => fetchAdminMembers(userId, serverId, options));
