'use server';

import { cookies } from 'next/headers';

import { type Design, DESIGN_COOKIE, isDesign } from '@/lib/designs';

const YEAR = 365 * 24 * 60 * 60;

/** Keep the design someone picked. Setting a cookie in an action also shows the page again, in that design. */
export async function setDesign(design: Design) {
  if (isDesign(design)) (await cookies()).set(DESIGN_COOKIE, design, { maxAge: YEAR, sameSite: 'lax' });
}
