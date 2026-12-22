'use client';

import { createContext, useContext, useState } from 'react';

import type { GuideSlug } from '@/lib/docs';
import { picksCookie } from '@/lib/picks';

interface Picks {
  picks: GuideSlug[];
  setPicks: (picks: GuideSlug[]) => void;
}

const PicksContext = createContext<Picks>({ picks: [], setPicks: () => {} });

/** What someone picked for their server, from the cookie the root layout read, so it's there from the start on every page. */
export function PicksProvider({ initial, children }: { initial: GuideSlug[]; children: React.ReactNode }) {
  const [picks, setState] = useState(initial);
  const setPicks = (next: GuideSlug[]) => {
    setState(next);
    document.cookie = picksCookie(next);
  };
  return <PicksContext value={{ picks, setPicks }}>{children}</PicksContext>;
}

export const usePicks = () => useContext(PicksContext);
