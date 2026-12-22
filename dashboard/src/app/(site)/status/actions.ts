'use server';

import type { InsightsRange, PublicInsightsAnswer } from 'bot/api';

import { BotError, fetchPublicInsights } from '@/lib/bot';

/** Everyone's use of the bot over another range. For everyone, logged in or not. */
export async function findPublicInsights(range: InsightsRange): Promise<{ answer: PublicInsightsAnswer } | { error: 'unavailable' }> {
  try {
    return { answer: await fetchPublicInsights(range) };
  } catch (error) {
    if (!(error instanceof BotError)) console.error('Failed to ask for the usage', error);
    return { error: 'unavailable' };
  }
}
