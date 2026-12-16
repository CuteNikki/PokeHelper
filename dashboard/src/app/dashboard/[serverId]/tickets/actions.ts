'use server';

import type { TicketPanelCreateInput, TicketPanelSaveInput, TicketsSettings, TicketTypeCreateInput, TicketTypeSaveInput } from 'bot/api';

import { changeWithBot as change } from '@/lib/action';
import * as bot from '@/lib/bot';

export const saveTickets = async (serverId: string, input: TicketsSettings) => change((userId) => bot.putTickets(userId, serverId, input));

export const createTicketPanel = async (serverId: string, input: TicketPanelCreateInput) => change((userId) => bot.postTicketPanel(userId, serverId, input));

export const saveTicketPanel = async (serverId: string, panelId: string, input: TicketPanelSaveInput) =>
  change((userId) => bot.putTicketPanel(userId, serverId, panelId, input));

export const deleteTicketPanel = async (serverId: string, panelId: string) => change((userId) => bot.deleteTicketPanel(userId, serverId, panelId));

export const postTicketPanelAgain = async (serverId: string, panelId: string) => change((userId) => bot.postTicketPanelAgain(userId, serverId, panelId));

export const createTicketType = async (serverId: string, panelId: string, input: TicketTypeCreateInput) =>
  change((userId) => bot.postTicketType(userId, serverId, panelId, input));

export const saveTicketType = async (serverId: string, typeId: string, input: TicketTypeSaveInput) =>
  change((userId) => bot.putTicketType(userId, serverId, typeId, input));

export const deleteTicketType = async (serverId: string, typeId: string) => change((userId) => bot.deleteTicketType(userId, serverId, typeId));
