'use server';

import type { StatsSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putStats } from '@/lib/bot';

export const saveStats = async (serverId: string, input: StatsSaveInput) => changeWithBot((userId) => putStats(userId, serverId, input));
