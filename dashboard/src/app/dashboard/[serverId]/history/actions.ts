'use server';

import { askBot } from '@/lib/action';
import * as bot from '@/lib/bot';

export const findHistory = async (serverId: string, query: bot.HistoryQuery) => askBot((userId) => bot.fetchHistory(userId, serverId, query));
