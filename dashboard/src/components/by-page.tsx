'use client';

import { usePathname } from 'next/navigation';

interface ByPageProps {
  /**
   * By the part of the address after the server's, with /* for one of several things on it, like a role menu, and again for what's on that.
   * The first that fits is taken, so a page with a name of its own goes before the ones with /*.
   */
  pages: Record<string, React.ReactNode>;
  fallback: React.ReactNode;
}

/** One of a server's pages, by the address: a loading file doesn't know which page is coming otherwise. */
export function ByPage({ pages, fallback }: ByPageProps) {
  const parts = usePathname().split('/').slice(3);
  const fits = (page: string) => {
    const names = page.split('/');
    return names.length === Math.max(1, parts.length) && names.every((name, index) => (name === '*' ? parts[index] : name === (parts[index] ?? '')));
  };
  const page = Object.keys(pages).find(fits);
  return page === undefined ? fallback : pages[page];
}

/**
 * A server's skeleton, or one of their own settings, which are at /dashboard/me, or the developers' pages at /dashboard/admin, as a loading
 * file doesn't know which is coming.
 */
export function ByPlace({ server, me, admin }: { server: React.ReactNode; me: React.ReactNode; admin: React.ReactNode }) {
  const [, , place] = usePathname().split('/');
  return place === 'me' ? me : place === 'admin' ? admin : server;
}
