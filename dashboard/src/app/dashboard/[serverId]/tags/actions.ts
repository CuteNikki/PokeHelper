'use server';

import type { TagCreateInput, TagSaveInput } from 'bot/api';

import { changeWithBot as change } from '@/lib/action';
import * as bot from '@/lib/bot';

export const createTag = async (serverId: string, input: TagCreateInput) => change((userId) => bot.createTag(userId, serverId, input));

export const saveTag = async (serverId: string, tagId: string, input: TagSaveInput) => change((userId) => bot.putTag(userId, serverId, tagId, input));

export const deleteTag = async (serverId: string, tagId: string) => change((userId) => bot.deleteTag(userId, serverId, tagId));
