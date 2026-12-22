'use client';

import type { ThemeName } from 'bot/api';
import { usePathname } from 'next/navigation';

/** What's around the footer: on the home page it's the ground under the night, so it's dark in both themes. On the other pages it's as always. */
export function Ground({ season, children }: { season: ThemeName; children: React.ReactNode }) {
  const isNight = usePathname() === '/';
  return (
    <div className={isNight ? 'dark bg-background text-foreground [&>footer]:border-t-0' : undefined} data-season={isNight ? season : undefined}>
      {children}
    </div>
  );
}
