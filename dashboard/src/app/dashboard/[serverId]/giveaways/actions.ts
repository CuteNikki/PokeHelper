'use server';

import type { GiveawayCreateInput, GiveawaySaveInput, GiveawaysSettings } from 'bot/api';

import { changeWithBot as change } from '@/lib/action';
import * as bot from '@/lib/bot';

export const saveGiveaways = async (serverId: string, input: GiveawaysSettings) => change((userId) => bot.putGiveaways(userId, serverId, input));

export const createGiveaway = async (serverId: string, input: GiveawayCreateInput) => change((userId) => bot.postGiveaway(userId, serverId, input));

export const saveGiveaway = async (serverId: string, giveawayId: string, input: GiveawaySaveInput) =>
  change((userId) => bot.putGiveaway(userId, serverId, giveawayId, input));

export const deleteGiveaway = async (serverId: string, giveawayId: string) => change((userId) => bot.deleteGiveaway(userId, serverId, giveawayId));

export const actOnGiveaway = async (serverId: string, giveawayId: string, action: bot.GiveawayAction) =>
  change((userId) => bot.actOnGiveaway(userId, serverId, giveawayId, action));
