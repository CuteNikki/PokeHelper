'use server';

import type { LevelingMessagesSaveInput } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { askBot } from '@/lib/action';
import { putLevelingMessages } from '@/lib/bot';

export async function saveLevelingMessages(serverId: string, input: LevelingMessagesSaveInput) {
  const result = await askBot((userId) => putLevelingMessages(userId, serverId, input));
  // The browser remembers pages it showed, so coming back to this one would show what it was before
  revalidatePath('/dashboard/[serverId]', 'layout');
  return result;
}
