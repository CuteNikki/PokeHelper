'use server';

import type { SuggestionsSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putSuggestions } from '@/lib/bot';

export const saveSuggestions = async (serverId: string, input: SuggestionsSaveInput) => changeWithBot((userId) => putSuggestions(userId, serverId, input));
