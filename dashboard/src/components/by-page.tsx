'use client';

import { usePathname } from 'next/navigation';

/** One of several things, by the last part of the address: a loading file doesn't know which page is coming otherwise. */
export function ByPage({ pages, fallback }: { pages: Record<string, React.ReactNode>; fallback: React.ReactNode }) {
  const last = usePathname().split('/').at(-1) ?? '';
  return pages[last] ?? fallback;
}
