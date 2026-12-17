import 'server-only';

import { redirect } from 'next/navigation';
import { cache } from 'react';

import { fetchMe } from '@/lib/bot';
import { allServers, DiscordError } from '@/lib/discord';
import { requireSession } from '@/lib/session';

/** The IDs of every server whoever is logged in is on, which the bot picks the ones it shares with them from. */
export async function myServerIds(token: string) {
  const servers = await allServers(token).catch((error) => {
    // They took the dashboard's access away in Discord's settings, or it ran out
    if (error instanceof DiscordError && error.status === 401) redirect('/login?error=expired');
    throw error;
  });
  return servers.map((server) => server.id);
}

/** Everything about whoever is logged in that isn't tied to a server, asked once for everything on a page. */
export const getMe = cache(async () => {
  const { user, token } = await requireSession();
  return fetchMe(user.id, await myServerIds(token));
});
