'use server';

import type { CaseEndInput, CaseLiftInput, CaseReasonInput } from 'bot/api';

import { askBot, changeWithBot } from '@/lib/action';
import * as bot from '@/lib/bot';

export const findCases = async (serverId: string, query: bot.CaseListQuery) => askBot((userId) => bot.fetchCaseList(userId, serverId, query));

export const findCase = async (serverId: string, caseId: string) => askBot((userId) => bot.fetchCase(userId, serverId, caseId));

export const saveCaseReason = async (serverId: string, caseId: string, input: CaseReasonInput) =>
  changeWithBot((userId) => bot.putCaseReason(userId, serverId, caseId, input));

export const deleteCase = async (serverId: string, caseId: string) => changeWithBot((userId) => bot.deleteCase(userId, serverId, caseId));

export const saveCaseEnd = async (serverId: string, caseId: string, input: CaseEndInput) =>
  changeWithBot((userId) => bot.putCaseEnd(userId, serverId, caseId, input));

export const liftCase = async (serverId: string, caseId: string, input: CaseLiftInput) =>
  changeWithBot((userId) => bot.postCaseLift(userId, serverId, caseId, input));
