'use server';

import type { FeatureName } from 'bot/api';

import { changeWithBot } from '@/lib/action';
import { putFeature } from '@/lib/bot';

/** Turn a feature on or off, without changing how it's set up. */
export const switchFeature = async (serverId: string, feature: FeatureName, enabled: boolean) =>
  changeWithBot((userId) => putFeature(userId, serverId, feature, { enabled }));
