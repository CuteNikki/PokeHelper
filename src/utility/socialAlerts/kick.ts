import { FetchError } from 'utility/socialAlerts/fetch';

const TOKEN_URL = 'https://id.kick.com/oauth/token';
const API = 'https://api.kick.com/public/v1';
const TIMEOUT = 10_000;
/** A token is renewed a little before Kick says it runs out. */
const TOKEN_MARGIN = 60_000;

let token: { value: string; expiresAt: number } | null = null;

/** Whether the bot has the keys of its own Kick app, which Kick needs for anything. */
export const hasKickKeys = () => Boolean(process.env.KICK_CLIENT_ID && process.env.KICK_CLIENT_SECRET);

/** The app's token, which needs nobody to log in, made once and kept until it runs out. */
async function appToken(): Promise<string> {
  if (token && token.expiresAt > Date.now()) return token.value;
  if (!hasKickKeys()) throw new FetchError('The bot has no Kick keys');
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: process.env.KICK_CLIENT_ID ?? '',
      client_secret: process.env.KICK_CLIENT_SECRET ?? '',
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new FetchError(`Kick refused the app's keys with ${response.status}`);
  const { access_token: value, expires_in: expiresIn } = (await response.json()) as { access_token: string; expires_in: number };
  token = { value, expiresAt: Date.now() + expiresIn * 1000 - TOKEN_MARGIN };
  return value;
}

export interface KickChannel {
  broadcaster_user_id: number;
  slug: string;
  stream_title: string;
  category: { name: string } | null;
  stream: { is_live: boolean; start_time: string; thumbnail: string | null } | null;
}

/** A channel by its name or its broadcaster's ID, with a new token once when the old one stopped working. */
async function channel(query: { slug: string } | { broadcaster_user_id: string }, isRetry = false): Promise<KickChannel | null> {
  const response = await fetch(`${API}/channels?${new URLSearchParams(query).toString()}`, {
    headers: { Authorization: `Bearer ${await appToken()}` },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (response.status === 401 && !isRetry) {
    token = null;
    return channel(query, true);
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new FetchError(`Kick answered ${response.status} for channels`);
  return ((await response.json()) as { data: KickChannel[] }).data[0] ?? null;
}

/** A Kick channel's name from what was typed: the name, with or without @, or a link to it. */
export const kickSlug = (input: string) => /^(?:https?:\/\/)?(?:www\.)?(?:kick\.com\/)?@?([\w-]{1,25})\/?$/i.exec(input.trim())?.[1]?.toLowerCase() ?? null;

export const kickChannelBySlug = (slug: string) => channel({ slug });
export const kickChannel = (broadcasterId: string) => channel({ broadcaster_user_id: broadcasterId });
