'use server';

import { redirect } from 'next/navigation';

import { revokeToken } from '@/lib/discord';
import { endSession, getSession } from '@/lib/session';

export async function logOut() {
  const session = await getSession();
  if (session) await revokeToken(session.token);
  await endSession();
  redirect('/login');
}
