'use client';

import { cn } from 'cn';

import { CONTENT_ID } from '@/components/skip-link';
import { SidebarInset } from '@/components/ui/sidebar';
import { useLeaving } from '@/components/unsaved-provider';

/** Where a server's page is. It's dimmed while another one loads, after a moment, so a quick switch doesn't flicker. */
export function ServerArea({ children }: { children: React.ReactNode }) {
  const { isLeaving } = useLeaving();
  return (
    <SidebarInset
      id={CONTENT_ID}
      tabIndex={-1}
      inert={isLeaving}
      aria-busy={isLeaving}
      className={cn('min-w-0 transition-opacity outline-none', isLeaving && 'opacity-50 delay-150')}
    >
      {children}
    </SidebarInset>
  );
}
