'use client';

import { cn } from 'cn';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { startTransition, useLayoutEffect, useOptimistic, useRef } from 'react';

import { useReducedMotion } from '@/components/motion';

const SLIDE = { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

interface TabsProps {
  label: string;
  tabs: { label: string; href: string; isOpen: boolean }[];
  /** Quieter, for ones that only sort or filter what's under the main tabs. */
  isMinor?: boolean;
}

/** Links that look like tabs. They go onto another line where there's no room for all of them. */
export function Tabs({ label, tabs, isMinor = false }: TabsProps) {
  const router = useRouter();
  const isReduced = useReducedMotion();
  // The one that was clicked, while its page is still on its way
  const [open, setOpen] = useOptimistic(tabs.findIndex((tab) => tab.isOpen));
  const marker = useRef<HTMLSpanElement>(null);
  const before = useRef<{ left: number; top: number; width: number } | null>(null);

  // The mark behind the open tab slides over from where it was
  useLayoutEffect(() => {
    const mark = marker.current;
    const tab = mark?.parentElement;
    if (!mark || !tab) return;
    const now = { left: tab.offsetLeft, top: tab.offsetTop, width: tab.offsetWidth };
    const from = before.current;
    before.current = now;
    if (!from || isReduced) return;
    mark.animate(
      [
        { translate: `${from.left - now.left}px ${from.top - now.top}px`, width: `${from.width}px` },
        { translate: '0 0', width: `${now.width}px` },
      ],
      SLIDE,
    );
  }, [open, isReduced]);

  return (
    <nav aria-label={label} className={cn('relative isolate inline-flex flex-wrap text-sm font-medium', !isMinor && 'rounded-lg border bg-card p-1')}>
      {tabs.map((tab, index) => (
        <Link
          key={tab.label}
          href={tab.href}
          scroll={false}
          prefetch={false}
          aria-current={tab.isOpen ? 'page' : undefined}
          onNavigate={(event) => {
            event.preventDefault();
            startTransition(() => {
              setOpen(index);
              router.push(tab.href, { scroll: false });
            });
          }}
          className={cn(
            'relative rounded-md px-3 py-1.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            index !== open ? 'text-muted-foreground hover:text-foreground' : isMinor ? 'text-primary dark:text-foreground' : 'text-primary-foreground',
          )}
        >
          {index === open && (
            <span
              ref={marker}
              aria-hidden
              className={cn('absolute inset-y-0 left-0 -z-10 w-full rounded-md', isMinor ? 'bg-primary/10 dark:bg-ring/25' : 'bg-primary')}
            />
          )}
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
