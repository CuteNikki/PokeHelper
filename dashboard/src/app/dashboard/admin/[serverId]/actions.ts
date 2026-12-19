'use server';

import { askBot } from '@/lib/action';
import { type AdminMembersQuery, fetchAdminMembers } from '@/lib/bot';

/** A page of a server's members, which the bot only shows its developers. */
export const findMembers = async (serverId: string, options: AdminMembersQuery) => askBot((userId) => fetchAdminMembers(userId, serverId, options));
