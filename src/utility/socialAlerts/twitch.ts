import { FetchError } from 'utility/socialAlerts/fetch';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const HELIX = 'https://api.twitch.tv/helix';
const TIMEOUT = 10_000;
/** A token is renewed a little before Twitch says it runs out. */
const TOKEN_MARGIN = 60_000;

let token: { value: string; expiresAt: number } | null = null;

/** Whether the bot has the keys of its own Twitch app, which Twitch needs for anything. */
export const hasTwitchKeys = () => Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET);

/** The app's token, which needs nobody to log in, made once and kept until it runs out. */
async function appToken(): Promise<string> {
  if (token && token.expiresAt > Date.now()) return token.value;
  if (!hasTwitchKeys()) throw new FetchError('The bot has no Twitch keys');
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: process.env.TWITCH_CLIENT_ID ?? '',
      client_secret: process.env.TWITCH_CLIENT_SECRET ?? '',
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new FetchError(`Twitch refused the app's keys with ${response.status}`);
  const { access_token: value, expires_in: expiresIn } = (await response.json()) as { access_token: string; expires_in: number };
  token = { value, expiresAt: Date.now() + expiresIn * 1000 - TOKEN_MARGIN };
  return value;
}

/** Ask Twitch's API, with a new token once when the old one stopped working. */
async function helix<T>(path: string, query: Record<string, string>, isRetry = false): Promise<T[]> {
  const response = await fetch(`${HELIX}/${path}?${new URLSearchParams(query).toString()}`, {
    headers: { 'Client-Id': process.env.TWITCH_CLIENT_ID ?? '', Authorization: `Bearer ${await appToken()}` },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (response.status === 401 && !isRetry) {
    token = null;
    return helix(path, query, true);
  }
  if (!response.ok) throw new FetchError(`Twitch answered ${response.status} for ${path}`);
  return ((await response.json()) as { data: T[] }).data;
}

interface TwitchUser {
  id: string;
  login: string;
  display_name: string;
}

interface TwitchStream {
  id: string;
  user_login: string;
  user_name: string;
  title: string;
  game_name: string;
  thumbnail_url: string;
}

interface TwitchVideo {
  id: string;
  user_name: string;
  title: string;
  url: string;
  thumbnail_url: string;
  type: 'upload' | 'archive' | 'highlight';
}

/** A Twitch account from what was typed: its name, with or without @, or a link to its channel. */
export const twitchLogin = (input: string) =>
  /^(?:https?:\/\/)?(?:www\.|m\.)?(?:twitch\.tv\/)?@?(\w{1,25})\/?$/i.exec(input.trim())?.[1]?.toLowerCase() ?? null;

export async function twitchUser(login: string): Promise<TwitchUser | null> {
  return (await helix<TwitchUser>('users', { login }))[0] ?? null;
}

/** The stream that's on right now, or null. */
export async function twitchStream(userId: string): Promise<TwitchStream | null> {
  return (await helix<TwitchStream>('streams', { user_id: userId }))[0] ?? null;
}

/** The newest uploads and highlights, newest first. Past broadcasts are left out, as Twitch makes them when a stream starts, which its live post is about. */
export async function twitchVideos(userId: string, count: number): Promise<TwitchVideo[]> {
  const videos = await helix<TwitchVideo>('videos', { user_id: userId, type: 'all', first: String(count) });
  return videos.filter((video) => video.type !== 'archive');
}
