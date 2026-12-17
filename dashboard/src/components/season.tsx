'use client';

import type { ThemeName } from 'bot/api';
import { createContext, useContext } from 'react';

/** The season the website wears, like the bot's profile, from the root layout. */
const SeasonContext = createContext<ThemeName>('standard');

export function SeasonProvider({ season, children }: { season: ThemeName; children: React.ReactNode }) {
  return <SeasonContext value={season}>{children}</SeasonContext>;
}

export const useSeason = () => useContext(SeasonContext);
