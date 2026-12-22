import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { cn } from 'cn';
import { ArrowRight, Rocket } from 'lucide-react';

import { numberOf } from '@/lib/dex';
import { GROUPS, guidePath } from '@/lib/docs';
import { pageMetadata } from '@/lib/metadata';
import { order } from '@/lib/order';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('docs');
  return pageMetadata({ title: t('title'), description: t('about'), path: '/docs' });
}

/** Where new people start, which stands out above the other guides. */
const START = 'getting-started';

/**
 * How wide a guide's card is, out of 2 columns, or 6 where there's more room: three in a row, and what's left over shares the last rows, so
 * they're always full.
 */
function widthOf(index: number, count: number) {
  // One left over takes a card of the row before it along, so there are two rows of two
  const inPairs = count % 3 === 1 ? 4 : count % 3;
  return cn(index === count - 1 && count % 2 === 1 && 'sm:col-span-2', index >= count - inPairs ? 'xl:col-span-3' : 'xl:col-span-2');
}

export default async function Page() {
  const t = await getTranslations();
  const groups = GROUPS.map(({ label, guides }) => ({ label, guides: guides.filter(({ slug }) => slug !== START) }));
  return (
    <>
      <h1 className='reveal-load font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t('docs.title')}</h1>
      <p className='mt-3 max-w-2xl reveal-load text-lg text-pretty text-muted-foreground'>{t('docs.about')}</p>
      <Link
        href={guidePath(START)}
        style={order(1)}
        className='group mt-8 flex reveal-load items-center gap-4 rounded-2xl bg-primary p-5 text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-5 sm:p-6'
      >
        <Rocket aria-hidden className='size-8 shrink-0 sm:size-10' />
        <span className='min-w-0 flex-1'>
          <span className='block font-heading text-xl leading-tight font-extrabold sm:text-2xl'>{t(`guides.${START}.title`)}</span>
          <span className='mt-1 block text-pretty text-primary-foreground/85'>{t(`guides.${START}.about`)}</span>
        </span>
        <ArrowRight aria-hidden className='size-5 shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none' />
      </Link>
      {groups.map(({ label, guides }, index) => (
        <section key={label} className='mt-12 reveal-load' style={order(index + 2)}>
          <h2 className='font-heading text-2xl font-extrabold'>{t(`docs.groups.${label}`)}</h2>
          <ul className='mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6 dex:gap-0 dex:border-t dex:sm:grid-cols-1 dex:xl:grid-cols-1'>
            {guides.map(({ slug, icon: Icon }, place) => (
              <li key={slug} className={cn(widthOf(place, guides.length), 'dex:col-span-1!')}>
                <Link
                  href={guidePath(slug)}
                  className='flex h-full lift gap-4 rounded-2xl border bg-linear-to-b from-primary/8 to-primary/3 p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring dark:from-ring/12 dark:to-ring/5 dex:translate-none dex:items-baseline dex:rounded-none dex:border-0 dex:border-b dex:bg-none dex:px-3 dex:py-3 dex:hover:bg-sun dex:hover:text-sun-foreground'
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
