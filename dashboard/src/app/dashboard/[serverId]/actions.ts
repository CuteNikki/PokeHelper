'use server';

import type { CardDrawInput, FeatureCardName } from 'bot/api';

import { askBot, changeWithBot } from '@/lib/action';
import { postCard, putFeature } from '@/lib/bot';

/** Turn a feature on or off, without changing how it's set up. */
export const switchFeature = async (serverId: string, feature: FeatureCardName, enabled: boolean) =>
  changeWithBot((userId) => putFeature(userId, serverId, feature, { enabled }));

/** A card as it is in the designer, drawn with an example of its kind of message, about whoever asks. */
export const drawCard = async (serverId: string, input: CardDrawInput) => askBot((userId) => postCard(userId, serverId, input));
