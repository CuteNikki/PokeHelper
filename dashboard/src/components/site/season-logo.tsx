'use client';

import { useSeason } from '@/components/season';

/** The bot's profile picture in the season it wears, like on Discord: made by art/site.ts. */
export function SeasonLogo() {
  // eslint-disable-next-line @next/next/no-img-element -- Small already
  return <img src={`/seasons/${useSeason()}.png`} alt='' className='size-8 rounded-full' />;
}
