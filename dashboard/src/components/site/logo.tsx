import { cn } from 'cn';
import Link from 'next/link';

import { SeasonLogo } from '@/components/site/season-logo';

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href='/'
      className={cn(
        'flex items-center gap-2 rounded-lg font-heading text-lg font-black whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <SeasonLogo />
      Poke Helper
    </Link>
  );
}
