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

/** A server's skeleton, or one of their own settings, which are at /dashboard/me, as a loading file doesn't know which is coming. */
export function ByPlace({ server, me }: { server: React.ReactNode; me: React.ReactNode }) {
  const [, , place] = usePathname().split('/');
  return place === 'me' ? me : server;
}
