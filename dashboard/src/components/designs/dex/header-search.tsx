'use client';

import { usePathname } from 'next/navigation';

import { DocsSearch, type SearchGroup } from '@/components/docs/search';

/** The search for guides and commands at the top of every page, but for the home page, which is a search itself, and the docs, which have it beside them. */
export function HeaderSearch({ groups }: { groups: SearchGroup[] }) {
  const pathname = usePathname();
  if (pathname === '/' || pathname.startsWith('/docs')) return null;
  return <DocsSearch groups={groups} className='h-9 w-64 justify-start text-muted-foreground max-lg:hidden' />;
}
