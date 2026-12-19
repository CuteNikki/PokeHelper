import type { NextRequest } from 'next/server';
import { redirect } from 'next/navigation';

import { exchangeCode, fetchUser } from '@/lib/discord';
import { env } from '@/lib/env';
import { startSession, takeLogin } from '@/lib/session';

async function logIn(code: string) {
  try {
    const { token, seconds, scopes } = await exchangeCode(code);
    await startSession({ user: await fetchUser(token), token, scopes }, seconds);
    return true;
  } catch (error) {
    console.error('Failed to log someone in', error);
    return false;
  }
}

/** Where Discord sends someone back to. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const login = await takeLogin();
  const code = searchParams.get('code');

  // They pressed cancel
  if (searchParams.get('error') === 'access_denied') redirect(`${env.dashboardUrl}/login`);
  if (!login || !code || searchParams.get('state') !== login.state || !(await logIn(code))) redirect(`${env.dashboardUrl}/login?error=failed`);
  redirect(`${env.dashboardUrl}${login.returnTo}`);
}
