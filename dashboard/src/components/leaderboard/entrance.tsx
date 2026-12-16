'use client';

import { useEffect, useState } from 'react';

/** How long the pieces of a page take to come in, in milliseconds. */
const ENTRANCE = 1500;

/**
 * Lets the leaderboards come in when they're opened. Going from one to another after that, only the places come in again, right away, and what
 * stays the same stays put.
 */
export function Entrance({ children }: { children: React.ReactNode }) {
  const [isOver, setIsOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsOver(true), ENTRANCE);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div data-settled={isOver || undefined} className='group/entrance [--lead:4] data-settled:[--lead:0]'>
      {children}
    </div>
  );
}
