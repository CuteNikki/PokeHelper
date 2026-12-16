'use server';

import type { CustomMessageCreateInput, CustomMessageSaveInput } from 'bot/api';

import { changeWithBot as change } from '@/lib/action';
import * as bot from '@/lib/bot';

export const createCustomMessage = async (serverId: string, input: CustomMessageCreateInput) =>
  change((userId) => bot.createCustomMessage(userId, serverId, input));

export const saveCustomMessage = async (serverId: string, messageId: string, input: CustomMessageSaveInput) =>
  change((userId) => bot.putCustomMessage(userId, serverId, messageId, input));

export const deleteCustomMessage = async (serverId: string, messageId: string, keepPost: boolean) =>
  change((userId) => bot.deleteCustomMessage(userId, serverId, messageId, keepPost));

export const postCustomMessage = async (serverId: string, messageId: string) => change((userId) => bot.postCustomMessage(userId, serverId, messageId));

export const discardCustomMessage = async (serverId: string, messageId: string) => change((userId) => bot.discardCustomMessage(userId, serverId, messageId));
