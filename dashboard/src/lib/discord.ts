import 'server-only';

import { env } from '@/lib/env';

/**
 * What the dashboard asks Discord itself: who someone is, which servers they're on, and changing who may use the bot's commands, which only
 * someone's own token can do. Everything else comes from the bot.
 */

const API = 'https://discord.com/api/v10';
/** What's needed to change who may use the bot's commands on a server. Logins from before it was asked for don't have it. */
export const COMMAND_PERMISSIONS_SCOPE = 'applications.commands.permissions.update';
const SCOPES = `identify guilds ${COMMAND_PERMISSIONS_SCOPE}`;
const TIMEOUT = 10_000;
/** Discord only allows asking for someone's servers about once a second, and every page needs them. */
const SERVERS_LIFETIME = 30_000;
/** The longest to wait when Discord says to slow down. */
const MAX_WAIT = 5_000;

export interface DiscordUser {
  id: string;
  name: string;
  avatar: string;
}

export interface DiscordServer {
  id: string;
  name: string;
  icon: string | null;
}

/** Discord didn't answer, or not with what was asked for. */
export class DiscordError extends Error {
  constructor(readonly status: number) {
    super(`Discord answered with ${status}`);
  }
}

/** Who a command permission is about, in Discord's numbers. */
const TARGET_TYPES = { role: 1, user: 2, channel: 3 } as const;

export interface CommandPermission {
  id: string;
  type: keyof typeof TARGET_TYPES;
  allow: boolean;
}

const redirectUri = () => `${env.dashboardUrl}/api/auth/callback`;

/** Where someone logs in. Who did before isn't asked again. */
export const loginUrl = (state: string) =>
  `https://discord.com/oauth2/authorize?${new URLSearchParams({
    client_id: env.clientId,
    response_type: 'code',
    redirect_uri: redirectUri(),
    scope: SCOPES,
    state,
    prompt: 'none',
  })}`;

async function request(path: string, init: RequestInit) {
  const response = await fetch(`${API}${path}`, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT) });
  if (response.ok || response.status !== 429) return response;
  const wait = Number(response.headers.get('Retry-After')) * 1000;
  if (!(wait <= MAX_WAIT)) return response;
  await new Promise((resolve) => setTimeout(resolve, wait));
  return fetch(`${API}${path}`, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT) });
}

async function ask<T>(path: string, token: string): Promise<T> {
  const response = await request(path, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new DiscordError(response.status);
  return response.json();
}

const postForm = (path: string, fields: Record<string, string>) =>
  request(path, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${env.clientId}:${env.clientSecret}`).toString('base64')}` },
    body: new URLSearchParams(fields),
  });

/** Turn the code someone comes back from Discord with into a token, with how many seconds it's valid and what it allows. */
export async function exchangeCode(code: string) {
  const response = await postForm('/oauth2/token', { grant_type: 'authorization_code', code, redirect_uri: redirectUri() });
  if (!response.ok) throw new DiscordError(response.status);
  const { access_token, expires_in, scope } = (await response.json()) as { access_token: string; expires_in: number; scope: string };
  return { token: access_token, seconds: expires_in, scopes: scope.split(' ') };
}

/**
 * Replace who may use one of the bot's commands on a server, or all of them by the application's ID, with someone's own token, as Discord
 * doesn't let bots do it. Discord checks that they may: they need to manage the server and its roles, and be able to use the command.
 */
export async function putCommandPermissions(token: string, serverId: string, commandId: string, permissions: CommandPermission[]) {
  const response = await request(`/applications/${env.clientId}/guilds/${serverId}/commands/${commandId}/permissions`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ permissions: permissions.map(({ id, type, allow }) => ({ id, type: TARGET_TYPES[type], permission: allow })) }),
  });
  if (!response.ok) throw new DiscordError(response.status);
}

/** Make a token worthless when logging out. If Discord can't be reached, it still ends by itself after a week. */
export const revokeToken = (token: string) => postForm('/oauth2/token/revoke', { token, token_type_hint: 'access_token' }).catch(() => null);

const ICON_SIZE = 128;
const picture = (path: string) => `https://cdn.discordapp.com/${path}.webp?size=${ICON_SIZE}`;

/** The picture Discord shows for someone without one, which goes by their ID. */
const defaultAvatar = (id: string) => `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(id) >> BigInt(22)) % BigInt(6))}.png`;

export async function fetchUser(token: string): Promise<DiscordUser> {
  const user = await ask<{ id: string; username: string; global_name: string | null; avatar: string | null }>('/users/@me', token);
  return {
    id: user.id,
    name: user.global_name ?? user.username,
    avatar: user.avatar ? picture(`avatars/${user.id}/${user.avatar}`) : defaultAvatar(user.id),
  };
}

const ADMINISTRATOR = BigInt(1) << BigInt(3);
const MANAGE_SERVER = BigInt(1) << BigInt(5);

interface JoinedServer extends DiscordServer {
  isManaged: boolean;
}

async function fetchServers(token: string): Promise<JoinedServer[]> {
  const servers = await ask<{ id: string; name: string; icon: string | null; owner: boolean; permissions: string }[]>('/users/@me/guilds', token);
  return servers.map(({ id, name, icon, owner, permissions }) => ({
    id,
    name,
    icon: icon && picture(`icons/${id}/${icon}`),
    isManaged: owner || (BigInt(permissions) & (ADMINISTRATOR | MANAGE_SERVER)) !== BigInt(0),
  }));
}

const known = new Map<string, { servers: Promise<JoinedServer[]>; until: number }>();

/** Every server someone is on, which are remembered for a moment. */
function joinedServers(token: string): Promise<JoinedServer[]> {
  const now = Date.now();
  for (const [entry, { until }] of known) if (until < now) known.delete(entry);
  const remembered = known.get(token);
  if (remembered) return remembered.servers;

  const servers = fetchServers(token);
  known.set(token, { servers, until: now + SERVERS_LIFETIME });
  // A failure isn't remembered
  servers.catch(() => known.delete(token));
  return servers;
}

const withoutManaged = ({ isManaged: _, ...server }: JoinedServer): DiscordServer => server;

/** The servers someone manages. */
export const managedServers = async (token: string) => (await joinedServers(token)).filter((server) => server.isManaged).map(withoutManaged);

/** Every server someone is on, also ones they don't manage, for what's about them, like where their birthday is announced. */
export const allServers = async (token: string) => (await joinedServers(token)).map(withoutManaged);
