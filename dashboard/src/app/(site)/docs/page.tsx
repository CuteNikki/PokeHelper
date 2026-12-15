import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import Link from 'next/link';

import { LINK } from '@/components/site/prose';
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
          <ul className='mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {guides.map(({ slug, icon: Icon }) => (
              <li key={slug}>
                <Link
                  href={guidePath(slug)}
                  className='flex h-full lift gap-4 rounded-2xl border bg-muted/40 p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
                >
                  <Icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring' />
                  <span>
                    <span className='block font-heading text-lg leading-tight font-extrabold'>{t(`guides.${slug}.title`)}</span>
                    <span className='mt-1 block text-sm text-pretty text-muted-foreground'>{t(`guides.${slug}.about`)}</span>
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
