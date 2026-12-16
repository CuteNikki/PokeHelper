'use client';

import { useLayoutEffect, useRef } from 'react';

/** When the first landscape started moving. */
let start: CSSNumberish | null = null;

/** Keeps what moves forever in it going from where the page before left off, instead of jumping back, as each page has its own landscape. */
export function InStep({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    for (const animation of ref.current?.getAnimations({ subtree: true }) ?? []) {
      // Not what moves with scrolling
      if (animation.timeline !== document.timeline) continue;
      start ??= animation.startTime ?? document.timeline.currentTime;
      animation.startTime = start;
    }
  }, []);
  return (
    <div ref={ref} aria-hidden className={className}>
      {children}
    </div>
  );
}
