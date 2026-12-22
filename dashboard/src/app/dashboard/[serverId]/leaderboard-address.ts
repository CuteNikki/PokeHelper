'use server';

import type { LeaderboardAddressInput } from 'bot/api';

import { changeWithBot as change } from '@/lib/action';
import { putLeaderboardAddress } from '@/lib/bot';

export const saveLeaderboardAddress = async (serverId: string, input: LeaderboardAddressInput) =>
  change((userId) => putLeaderboardAddress(userId, serverId, input));
