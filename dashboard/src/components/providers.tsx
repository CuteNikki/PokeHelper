'use client';

import { ThemeProvider } from 'next-themes';

import { Toaster } from '@/components/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UnsavedProvider } from '@/components/unsaved-provider';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute='class' defaultTheme='system' enableSystem disableTransitionOnChange>
      <TooltipProvider>
        <UnsavedProvider>{children}</UnsavedProvider>
      </TooltipProvider>
      <Toaster />
    </ThemeProvider>
  );
}
