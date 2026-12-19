import 'server-only';

import { createHash } from 'node:crypto';

import { EncryptJWT, jwtDecrypt, type JWTPayload } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { LOGIN_COOKIE, SESSION_COOKIE } from '@/lib/cookies';
import type { DiscordUser } from '@/lib/discord';
import { env } from '@/lib/env';

/**
 * Who's logged in, kept in an encrypted cookie rather than a database. It has their Discord token, which says who they are and which servers
 * they're on, and can change who may use the bot's commands, and never reaches the browser's scripts. What they may do is checked by the bot
 * on every request.
 */
export interface Session {
  user: DiscordUser;
  token: string;
  /** What the token allows, missing in logins from before it was kept. */
  scopes?: string[];
}

/** What's remembered while they're at Discord logging in. */
interface Login {
  /** Sent along and back, so a login someone else started isn't taken. */
  state: string;
  returnTo: string;
}

const LOGIN_SECONDS = 10 * 60;
const ENCRYPTION = { alg: 'dir', enc: 'A256GCM' };

/** The secret can have any length, while the key needs 256 bits. */
const key = () => createHash('sha256').update(env.sessionSecret).digest();

/** Put something in an encrypted cookie. The purpose is part of it, so one cookie can't be passed off as the other. */
async function seal(name: string, content: JWTPayload, seconds: number) {
  const value = await new EncryptJWT(content).setProtectedHeader(ENCRYPTION).setAudience(name).setExpirationTime(`${seconds}s`).encrypt(key());
  (await cookies()).set(name, value, { httpOnly: true, sameSite: 'lax', secure: env.dashboardUrl.startsWith('https:'), path: '/', maxAge: seconds });
}

async function open<T>(name: string): Promise<T | null> {
  const value = (await cookies()).get(name)?.value;
  if (!value) return null;
  try {
    const { payload } = await jwtDecrypt<T>(value, key(), { audience: name });
    return payload;
  } catch {
    // Expired, or from before the secret changed
    return null;
  }
}

export const startLogin = (login: Login) => seal(LOGIN_COOKIE, { ...login }, LOGIN_SECONDS);

/** The login that was started, which can only be finished once. */
export async function takeLogin() {
  const login = await open<Login>(LOGIN_COOKIE);
  (await cookies()).delete(LOGIN_COOKIE);
  return login;
}

export const startSession = (session: Session, seconds: number) => seal(SESSION_COOKIE, { ...session }, seconds);
export const endSession = async () => (await cookies()).delete(SESSION_COOKIE);

export const getSession = cache(() => open<Session>(SESSION_COOKIE));

/** Who's logged in, or off to the login page. */
export async function requireSession() {
  return (await getSession()) ?? redirect('/login');
}
