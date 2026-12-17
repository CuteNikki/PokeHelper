'use client';

import type { ThemeName } from 'bot/api';
import { ThemeProvider } from 'next-themes';

import { SeasonProvider } from '@/components/season';

import { Toaster } from '@/components/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UnsavedProvider } from '@/components/unsaved-provider';

export function Providers({ season, children }: { season: ThemeName; children: React.ReactNode }) {
  return (
    <SeasonProvider season={season}>
      <ThemeProvider attribute='class' defaultTheme='system' enableSystem disableTransitionOnChange>
        <TooltipProvider>
          <UnsavedProvider>{children}</UnsavedProvider>
        </TooltipProvider>
        <Toaster />
      </ThemeProvider>
    </SeasonProvider>
  );
}
