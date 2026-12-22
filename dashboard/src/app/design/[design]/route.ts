import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { DESIGN_COOKIE, isDesign } from '@/lib/designs';

const YEAR = 365 * 24 * 60 * 60;

/** A link to the website in one of its designs, like /design/dex, which stays in it. */
export async function GET(_: Request, { params }: RouteContext<'/design/[design]'>) {
  const { design } = await params;
  if (isDesign(design)) (await cookies()).set(DESIGN_COOKIE, design, { maxAge: YEAR, sameSite: 'lax' });
  redirect('/');
}
