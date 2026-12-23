import 'server-only';

import type { ServerSummary } from 'bot/api';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { BotError, fetchBotServers, fetchServer } from '@/lib/bot';
import { DiscordError, type DiscordServer, managedServers } from '@/lib/discord';
import { requireSession } from '@/lib/session';

/** A server they manage that doesn't have the bot yet, with the link that adds it. */
export interface OtherServer extends DiscordServer {
  invite: string;
}

export interface ServerList {
  bot: { name: string; avatar: string };
  servers: ServerSummary[];
  others: OtherServer[];
  /** Whether they're one of the bot's developers, who see every server it's on. */
  isDeveloper: boolean;
}

function inviteTo(invite: string, serverId: string) {
  const url = new URL(invite);
  url.searchParams.set('guild_id', serverId);
  url.searchParams.set('disable_guild_select', 'true');
  return url.href;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en');

/** The servers whoever is logged in manages, with the bot or not. */
export const getManagedServers = cache(async () => {
  const { token } = await requireSession();
  return managedServers(token).catch((error) => {
    // They took the dashboard's access away in Discord's settings, or it ran out
    if (error instanceof DiscordError && error.status === 401) redirect('/login?error=expired');
    throw error;
  });
});

/** The servers of whoever is logged in, asked once for everything on a page. */
export const getServerList = cache(async (): Promise<ServerList> => {
  const [{ user }, managed] = await Promise.all([requireSession(), getManagedServers()]);
  const { bot, servers, isDeveloper } = await fetchBotServers(
    user.id,
    managed.map((server) => server.id),
  );
  const withBot = new Set(servers.map((server) => server.id));
  return {
    bot: { name: bot.name, avatar: bot.avatar },
    servers: servers.toSorted(byName),
    others: managed
      .filter((server) => !withBot.has(server.id))
      .map((server) => ({ ...server, invite: inviteTo(bot.invite, server.id) }))
      .toSorted(byName),
    isDeveloper,
  };
});

/** Run something for a server, showing that there's none if the bot isn't on it or they may not manage it. */
export async function orNotFound<T>(answer: Promise<T>): Promise<T> {
  return answer.catch((error) => {
    if (error instanceof BotError && ['notFound', 'gone', 'forbidden', 'blacklisted', 'invalid'].includes(error.code)) notFound();
    throw error;
  });
}

export const getServer = cache(async (serverId: string) => orNotFound(fetchServer((await requireSession()).user.id, serverId)));
