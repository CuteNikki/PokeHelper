'use server';

import type { WelcomeSaveInput, WelcomeTestInput } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { askBot } from '@/lib/action';
import { postWelcomeTest, putWelcome } from '@/lib/bot';

export async function saveWelcome(serverId: string, input: WelcomeSaveInput) {
  const result = await askBot((userId) => putWelcome(userId, serverId, input));
  // The browser remembers pages it showed, so going back to this one or the overview would show what it was before
  revalidatePath('/dashboard/[serverId]', 'layout');
  return result;
}

export async function testWelcome(serverId: string, input: WelcomeTestInput) {
  return askBot((userId) => postWelcomeTest(userId, serverId, input));
}
