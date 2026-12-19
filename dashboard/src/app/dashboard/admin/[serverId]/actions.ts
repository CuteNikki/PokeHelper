'use server';

import type { InsightsRange } from 'bot/api';

import { askBot } from '@/lib/action';
import { type AdminMembersQuery, fetchAdminMembers, fetchAnyInsights } from '@/lib/bot';

/** A page of a server's members, which the bot only shows its developers. */
export const findMembers = async (serverId: string, options: AdminMembersQuery) => askBot((userId) => fetchAdminMembers(userId, serverId, options));

/** A server's insights, which the bot only shows its developers here. */
export const findAnyInsights = async (serverId: string, range: InsightsRange) => askBot((userId) => fetchAnyInsights(userId, serverId, range));
