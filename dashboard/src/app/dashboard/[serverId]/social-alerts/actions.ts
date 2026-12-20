'use server';

import type { SocialAlertsSaveInput } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putSocialAlerts } from '@/lib/bot';

export const saveSocialAlerts = async (serverId: string, input: SocialAlertsSaveInput) => changeWithBot((userId) => putSocialAlerts(userId, serverId, input));
