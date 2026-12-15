import { useTranslations } from 'next-intl';
import Link from 'next/link';

import { LanguageLinks } from '@/components/language-menu';
import { Logo } from '@/components/site/logo';
import { BASICS, guidePath } from '@/lib/docs';
import { LINKS } from '@/lib/site';

export function SiteFooter() {
  const t = useTranslations();
  const columns = [
    {
      title: t('site.footer.bot'),
      links: [
        { href: '/invite', label: t('common.addToDiscord') },
        { href: '/dashboard', label: t('common.dashboard') },
        { href: '/changelog', label: t('site.footer.changelog') },
        { href: '/status', label: t('site.footer.status') },
        { href: LINKS.github, label: 'GitHub' },
      ],
    },
    {
      title: t('site.docs'),
      links: [
        ...BASICS.guides.map(({ slug }) => ({ href: guidePath(slug), label: t(`guides.${slug}.title`) })),
        { href: '/faq', label: t('site.footer.faq') },
        { href: '/docs', label: t('site.allGuides') },
      ],
    },
    {
      title: t('site.footer.legal'),
      links: [
        { href: LINKS.privacy, label: t('site.footer.privacy') },
        { href: LINKS.terms, label: t('site.footer.terms') },
        { href: LINKS.imprint, label: t('site.footer.imprint') },
      ],
    },
  ];
  return (
    <footer className='border-t'>
      <div className='shell py-14'>
        <div className='grid grid-cols-2 gap-8 sm:grid-cols-[2fr_1fr_1fr_1fr]'>
          <div className='max-sm:col-span-2'>
            <Logo className='w-fit' />
            <p className='mt-3 max-w-56 text-sm text-muted-foreground'>{t('site.footer.about')}</p>
          </div>
          {columns.map((column) => (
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
        <div className='mt-12 flex flex-wrap items-start justify-between gap-x-10 gap-y-4 border-t pt-6 text-sm text-muted-foreground'>
          <p className='max-w-2xl'>{t('site.footer.disclaimer')}</p>
          <LanguageLinks />
        </div>
      </div>
    </footer>
  );
}
