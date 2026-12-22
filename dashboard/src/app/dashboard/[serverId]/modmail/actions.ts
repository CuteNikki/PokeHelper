'use server';

import type { ModmailSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import * as bot from '@/lib/bot';

export const saveModmail = async (serverId: string, input: ModmailSaveInput) => changeWithBot((userId) => bot.putModmail(userId, serverId, input));
