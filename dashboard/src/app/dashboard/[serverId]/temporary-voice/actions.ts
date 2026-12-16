'use server';

import type { TempVoiceSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putTempVoice } from '@/lib/bot';

export const saveTempVoice = async (serverId: string, input: TempVoiceSaveInput) => changeWithBot((userId) => putTempVoice(userId, serverId, input));
