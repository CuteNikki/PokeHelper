'use server';

import type { RoundCreateInput, RoundSaveInput } from 'bot/api';

import { changeWithBot as change } from '@/lib/action';
import * as bot from '@/lib/bot';

export const createRound = async (serverId: string, input: RoundCreateInput) => change((userId) => bot.createRound(userId, serverId, input));

export const saveRound = async (serverId: string, roundId: string, input: RoundSaveInput) => change((userId) => bot.putRound(userId, serverId, roundId, input));

export const deleteRound = async (serverId: string, roundId: string) => change((userId) => bot.deleteRound(userId, serverId, roundId));
