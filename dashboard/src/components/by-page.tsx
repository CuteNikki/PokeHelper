'use client';

import { usePathname } from 'next/navigation';

interface ByPageProps {
  /** By the part of the address after the server's, with /* for one of several things on it, like a role menu, and again for what's on that. */
  pages: Record<string, React.ReactNode>;
  fallback: React.ReactNode;
}

/** One of a server's pages, by the address: a loading file doesn't know which page is coming otherwise. */
export function ByPage({ pages, fallback }: ByPageProps) {
  const [page = '', ...items] = usePathname().split('/').slice(3);
  return pages[[page, ...items.map(() => '*')].join('/')] ?? fallback;
}
