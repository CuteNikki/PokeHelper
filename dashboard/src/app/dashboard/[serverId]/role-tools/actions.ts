'use server';

import type { RoleChangeInput, RolePickInput } from 'bot/api';

import { askBot, changeWithBot } from '@/lib/action';
import { cancelRoleJob, fetchRoleJob, postRoleChange, postRoleCount, postRolePick } from '@/lib/bot';

export const countRoleChange = async (serverId: string, input: RoleChangeInput) => askBot((userId) => postRoleCount(userId, serverId, input));

export const startRoleChange = async (serverId: string, input: RoleChangeInput) => changeWithBot((userId) => postRoleChange(userId, serverId, input));

/** How far the server's role change is. */
export const loadRoleJob = async (serverId: string) => askBot((userId) => fetchRoleJob(userId, serverId));

export const stopRoleJob = async (serverId: string, jobId: string) => changeWithBot((userId) => cancelRoleJob(userId, serverId, { jobId }));

export const pickMembers = async (serverId: string, input: RolePickInput) => askBot((userId) => postRolePick(userId, serverId, input));
