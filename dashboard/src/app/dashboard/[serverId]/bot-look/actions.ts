'use server';

import type { BotLookSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putBotLook } from '@/lib/bot';

export const saveBotLook = async (serverId: string, input: BotLookSaveInput) => changeWithBot((userId) => putBotLook(userId, serverId, input));
