'use server';

import type { LevelingSaveInput } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { askBot } from '@/lib/action';
import { putLeveling } from '@/lib/bot';

export async function saveLeveling(serverId: string, input: LevelingSaveInput) {
  const result = await askBot((userId) => putLeveling(userId, serverId, input));
  // The browser remembers pages it showed, so going back to this one or the overview would show what it was before
  revalidatePath('/dashboard/[serverId]', 'layout');
  return result;
}
