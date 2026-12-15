import Link from 'next/link';

import { Logo } from '@/components/site/logo';
import { ThemeMenu } from '@/components/theme-menu';
import { Button } from '@/components/ui/button';

const LINKS = [
  { href: '/#features', label: 'Features' },
  { href: '/#setup', label: 'Setup' },
];

export function SiteHeader() {
  return (
    <header className='sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl'>
      <div className='shell flex h-14 items-center gap-2'>
        <Logo className='mr-4' />
        <nav className='flex gap-1 max-sm:hidden'>
          {LINKS.map(({ href, label }) => (
            <Button key={href} asChild variant='ghost'>
              <Link href={href}>{label}</Link>
            </Button>
          ))}
        </nav>
        <div className='ml-auto flex items-center gap-2'>
          <ThemeMenu />
          <Button asChild>
            <Link href='/dashboard' prefetch={false}>
              Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
