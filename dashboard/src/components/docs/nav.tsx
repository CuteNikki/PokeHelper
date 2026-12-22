'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { GROUPS, guidePath } from '@/lib/docs';
import { MORE_PAGES } from '@/lib/site';

export const NAV_LINK =
  'flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-primary/10 aria-[current]:text-primary dark:aria-[current]:bg-ring/15 dark:aria-[current]:text-ring dex:aria-[current]:bg-sun dex:aria-[current]:text-sun-foreground';

/** Every guide, and the site's other pages, with the one that's open marked. */
export function DocsNav() {
  const t = useTranslations();
  const pathname = usePathname();
  return (
    <nav aria-label={t('site.guides')} className='grid gap-7'>
      {GROUPS.map(({ label, guides }) => (
        <div key={label}>
          <p className='px-3 font-heading font-extrabold'>{t(`docs.groups.${label}`)}</p>
          <ul className='mt-2 grid gap-0.5'>
            {guides.map(({ slug, icon: Icon }) => (
              <li key={slug}>
                <Link href={guidePath(slug)} aria-current={pathname === guidePath(slug) ? 'page' : undefined} className={NAV_LINK}>
                  <Icon className='size-4 shrink-0' />
                  {t(`guides.${slug}.title`)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <p className='px-3 font-heading font-extrabold'>{t('site.more')}</p>
        <ul className='mt-2 grid gap-0.5'>
          {MORE_PAGES.map(({ page, href, icon: Icon }) => (
            <li key={page}>
              <Link href={href} aria-current={pathname === href ? 'page' : undefined} className={NAV_LINK}>
                <Icon className='size-4 shrink-0' />
                {t(`pages.${page}.label`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
