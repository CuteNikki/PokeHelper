import { redirect } from 'next/navigation';

import { fetchBot } from '@/lib/bot';

/** Adds the bot to a server, a link that stays the same whatever the bot asks for. */
export async function GET() {
  const { invite } = await fetchBot();
  redirect(invite);
}
