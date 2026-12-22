'use server';

import { askBot } from '@/lib/action';
import * as bot from '@/lib/bot';

export const findActivity = async (serverId: string, query: string) => askBot((userId) => bot.fetchActivity(userId, serverId, query));

export const findMemberActivity = async (serverId: string, memberId: string, query: string) =>
  askBot((userId) => bot.fetchMemberActivity(userId, serverId, memberId, query));
