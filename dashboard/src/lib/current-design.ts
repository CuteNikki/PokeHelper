import 'server-only';

import { cookies } from 'next/headers';
import { cache } from 'react';

import { DEFAULT_DESIGN, type Design, DESIGN_COOKIE, isDesign } from '@/lib/designs';

/** The design someone looks at the website in. */
export const currentDesign = cache(async (): Promise<Design> => {
  const picked = (await cookies()).get(DESIGN_COOKIE)?.value;
  return isDesign(picked) ? picked : DEFAULT_DESIGN;
});
