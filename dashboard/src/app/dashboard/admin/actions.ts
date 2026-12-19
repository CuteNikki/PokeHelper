'use server';

import type { InsightsRange } from 'bot/api';

import { askBot } from '@/lib/action';
import { fetchAdminUsage } from '@/lib/bot';

/** Every server's usage together, for the bot's developers. */
export const findAdminUsage = async (range: InsightsRange) => askBot((userId) => fetchAdminUsage(userId, range));
