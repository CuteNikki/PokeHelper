'use server';

import type { BirthdaysSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putBirthdays } from '@/lib/bot';

export const saveBirthdays = async (serverId: string, input: BirthdaysSaveInput) => changeWithBot((userId) => putBirthdays(userId, serverId, input));
