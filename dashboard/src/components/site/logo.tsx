import { cn } from 'cn';
import Link from 'next/link';

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href='/'
      className={cn(
        'flex items-center gap-2 rounded-lg font-heading text-lg font-black whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
      <img src='/poke-helper.png' alt='' className='size-8 rounded-full' />
      Poke Helper
    </Link>
  );
}
