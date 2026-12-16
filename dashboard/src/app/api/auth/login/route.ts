import { randomBytes } from 'node:crypto';

import type { NextRequest } from 'next/server';
import { redirect } from 'next/navigation';

import { loginUrl } from '@/lib/discord';
import { env } from '@/lib/env';
import { startLogin } from '@/lib/session';

const HOME = '/dashboard';

/** The page to come back to, if it's one of the site's. */
function ownPath(returnTo: string | null) {
  if (!returnTo || !URL.canParse(returnTo, env.dashboardUrl)) return HOME;
  const url = new URL(returnTo, env.dashboardUrl);
  return url.origin === new URL(env.dashboardUrl).origin ? `${url.pathname}${url.search}` : HOME;
}

export async function GET(request: NextRequest) {
  const state = randomBytes(16).toString('hex');
  await startLogin({ state, returnTo: ownPath(request.nextUrl.searchParams.get('returnTo')) });
  redirect(loginUrl(state));
}
