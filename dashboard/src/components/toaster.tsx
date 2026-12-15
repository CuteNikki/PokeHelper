'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** Short messages in the corner, in the theme that's picked here rather than the system's. */
export function Toaster() {
  const { theme } = useTheme();
  return <Sonner position='top-right' theme={theme as ToasterProps['theme']} toastOptions={{ className: 'font-sans' }} />;
}
