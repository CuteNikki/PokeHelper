'use client';

import { ThemeProvider } from 'next-themes';

import { SettingsProvider } from '@/components/settings-provider';
import { Toaster } from '@/components/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute='class' defaultTheme='system' enableSystem disableTransitionOnChange>
      <TooltipProvider>
        <SettingsProvider>{children}</SettingsProvider>
      </TooltipProvider>
      <Toaster />
    </ThemeProvider>
  );
}
