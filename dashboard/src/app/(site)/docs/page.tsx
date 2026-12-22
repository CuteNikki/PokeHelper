import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import Link from 'next/link';

import { LINK } from '@/components/site/prose';
import { numberOf } from '@/lib/dex';
import { GROUPS, guidePath } from '@/lib/docs';
import { pageMetadata } from '@/lib/metadata';
import { order } from '@/lib/order';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('docs');
  return pageMetadata({ title: t('title'), description: t('about'), path: '/docs' });
}

export default async function Page() {
  const t = await getTranslations();
  return (
    <>
      <h1 className='reveal-load font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t('docs.title')}</h1>
      <p className='mt-3 max-w-2xl reveal-load text-lg text-pretty text-muted-foreground'>
        {t.rich('docs.intro', {
          start: (text) => (
            <Link href={guidePath('getting-started')} className={LINK}>
              {text}
            </Link>
          ),
        })}
      </p>
      {GROUPS.map(({ label, guides }, index) => (
        <section key={label} className='mt-12 reveal-load' style={order(index + 1)}>
          <h2 className='font-heading text-2xl font-extrabold'>{t(`docs.groups.${label}`)}</h2>
          <ul className='mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 dex:gap-0 dex:border-t dex:sm:grid-cols-1 dex:xl:grid-cols-1'>
            {guides.map(({ slug, icon: Icon }) => (
              <li key={slug}>
                <Link
                  href={guidePath(slug)}
                  className='flex h-full lift gap-4 rounded-2xl border bg-muted/40 p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring dex:translate-none dex:items-baseline dex:rounded-none dex:border-0 dex:border-b dex:bg-transparent dex:px-3 dex:py-3 dex:hover:bg-sun dex:hover:text-sun-foreground'
                >
                  <Icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring dex:hidden' />
                  <span className='hidden w-8 shrink-0 font-mono text-xs dex:block'>{numberOf(slug)}</span>
                  <span className='dex:grid dex:flex-1 dex:gap-x-6 dex:sm:grid-cols-[2fr_3fr] dex:sm:items-baseline'>
                    <span className='block font-heading text-lg leading-tight font-extrabold'>{t(`guides.${slug}.title`)}</span>
                    <span className='mt-1 block text-sm text-pretty text-muted-foreground dex:text-inherit'>{t(`guides.${slug}.about`)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
