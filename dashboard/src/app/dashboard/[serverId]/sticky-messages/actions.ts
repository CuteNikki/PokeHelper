'use server';

import type { StickySaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putStickies } from '@/lib/bot';

export const saveStickies = async (serverId: string, input: StickySaveInput) => changeWithBot((userId) => putStickies(userId, serverId, input));
