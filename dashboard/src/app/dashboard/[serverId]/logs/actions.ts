'use server';

import type { LogsSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putLogs } from '@/lib/bot';

export const saveLogs = async (serverId: string, input: LogsSaveInput) => changeWithBot((userId) => putLogs(userId, serverId, input));
