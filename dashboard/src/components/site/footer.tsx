import Link from 'next/link';

import { Logo } from '@/components/site/logo';
import { BASICS, guidePath } from '@/lib/docs';
import { LINKS } from '@/lib/site';

const COLUMNS = [
  {
    title: 'Bot',
    links: [
      { href: '/invite', label: 'Add to Discord' },
      { href: '/dashboard', label: 'Dashboard' },
      { href: LINKS.github, label: 'GitHub' },
    ],
  },
  {
    title: 'Docs',
    links: [...BASICS.guides.map(({ slug, title }) => ({ href: guidePath(slug), label: title })), { href: '/docs', label: 'All guides' }],
  },
  {
    title: 'Legal',
    links: [
      { href: LINKS.privacy, label: 'Privacy' },
      { href: LINKS.terms, label: 'Terms' },
      { href: LINKS.imprint, label: 'Imprint' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className='border-t'>
      <div className='shell py-14'>
        <div className='grid grid-cols-2 gap-8 sm:grid-cols-[2fr_1fr_1fr_1fr]'>
          <div className='max-sm:col-span-2'>
            <Logo className='w-fit' />
            <p className='mt-3 max-w-56 text-sm text-muted-foreground'>The games and tools a Pokémon community needs, in one bot.</p>
          </div>
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className='text-sm font-medium'>{column.title}</h2>
              <ul className='mt-3 grid justify-items-start gap-2 text-sm text-muted-foreground'>
                {column.links.map(({ href, label }) => (
                  <li key={href}>
                    {/* Not loaded before it's clicked, as some lead to Discord */}
                    <Link href={href} prefetch={false} className='hover:text-foreground'>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className='mt-10 border-t pt-6 text-xs text-muted-foreground'>
          Poke Helper is a fan project. It isn&apos;t affiliated with Nintendo, Game Freak, The Pokémon Company or Discord.
        </p>
      </div>
    </footer>
  );
}
