'use server';

import type { StarboardSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putStarboard } from '@/lib/bot';

export const saveStarboard = async (serverId: string, input: StarboardSaveInput) => changeWithBot((userId) => putStarboard(userId, serverId, input));
