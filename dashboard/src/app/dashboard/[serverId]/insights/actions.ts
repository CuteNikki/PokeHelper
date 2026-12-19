'use server';

import type { InsightsRange } from 'bot/api';

import { askBot } from '@/lib/action';
import * as bot from '@/lib/bot';

export const findInsights = async (serverId: string, range: InsightsRange) => askBot((userId) => bot.fetchInsights(userId, serverId, range));
