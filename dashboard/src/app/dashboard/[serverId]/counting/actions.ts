'use server';

import type { CountingSaveInput } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { askBot } from '@/lib/action';
import { putCountingSettings } from '@/lib/bot';

export async function saveCounting(serverId: string, input: CountingSaveInput) {
  const result = await askBot((userId) => putCountingSettings(userId, serverId, input));
  // The browser remembers pages it showed, so going back to this one or the overview would show what it was before
  revalidatePath('/dashboard/[serverId]', 'layout');
  return result;
}
