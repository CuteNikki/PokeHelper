import { type NextRequest, NextResponse } from 'next/server';

import { SESSION_COOKIE } from '@/lib/cookies';

/** Sends whoever isn't logged in to the login page, and back to where they wanted to go after. Pages check the login itself. */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?${new URLSearchParams({ returnTo: request.nextUrl.pathname })}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/dashboard/:path*', '/appeal'] };
