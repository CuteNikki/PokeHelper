'use server';

import type { SocialAlertCreateInput, SocialAlertSaveInput } from 'bot/api';

import { changeWithBot as change } from '@/lib/action';
import * as bot from '@/lib/bot';

export const createSocialAlert = async (serverId: string, input: SocialAlertCreateInput) => change((userId) => bot.createSocialAlert(userId, serverId, input));

export const saveSocialAlert = async (serverId: string, alertId: string, input: SocialAlertSaveInput) =>
  change((userId) => bot.putSocialAlert(userId, serverId, alertId, input));

export const deleteSocialAlert = async (serverId: string, alertId: string) => change((userId) => bot.deleteSocialAlert(userId, serverId, alertId));
