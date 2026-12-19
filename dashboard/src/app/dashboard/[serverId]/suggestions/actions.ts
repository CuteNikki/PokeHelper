'use server';

import type { SuggestionsSaveInput, SuggestionStatus, SuggestionStatusInput } from 'bot/api';

import { askBot, changeWithBot } from '@/lib/action';
import * as bot from '@/lib/bot';

export const saveSuggestions = async (serverId: string, input: SuggestionsSaveInput) => changeWithBot((userId) => bot.putSuggestions(userId, serverId, input));

export const findSuggestions = async (serverId: string, query: bot.SuggestionListQuery) => askBot((userId) => bot.fetchSuggestionList(userId, serverId, query));

export const deleteSuggestionsWithStatus = async (serverId: string, status: SuggestionStatus, keepPosts: boolean) =>
  changeWithBot((userId) => bot.deleteSuggestionsWithStatus(userId, serverId, status, keepPosts));

export const saveSuggestionStatus = async (serverId: string, suggestionId: string, input: SuggestionStatusInput) =>
  changeWithBot((userId) => bot.putSuggestionStatus(userId, serverId, suggestionId, input));

export const deleteSuggestion = async (serverId: string, suggestionId: string, keepPost: boolean) =>
  changeWithBot((userId) => bot.deleteSuggestion(userId, serverId, suggestionId, keepPost));
