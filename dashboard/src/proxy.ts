import { type NextRequest, NextResponse } from 'next/server';

import { LAST_SERVER_COOKIE, SESSION_COOKIE } from '@/lib/cookies';

const LAST_SERVER_SECONDS = 365 * 24 * 60 * 60;

/** Sends whoever isn't logged in to the login page, and remembers the server that was looked at last. Pages check the login itself. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = pathname === '/' ? '' : `?${new URLSearchParams({ returnTo: pathname })}`;
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  const serverId = /^\/(\d+)(?:\/|$)/.exec(pathname)?.[1];
  if (serverId) response.cookies.set(LAST_SERVER_COOKIE, serverId, { httpOnly: true, sameSite: 'lax', maxAge: LAST_SERVER_SECONDS });
  return response;
}

export const config = { matcher: ['/((?!api/|_next/|login|.*\\.).*)'] };
