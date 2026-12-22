import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { cn } from 'cn';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GuideText } from '@/components/docs/guide-text';
import { Commands } from '@/components/docs/reference';
import { Contents } from '@/components/site/contents';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { numberOf } from '@/lib/dex';
import { type Guide, GUIDES, guidePath } from '@/lib/docs';
import { pageMetadata } from '@/lib/metadata';
import { idOf, titlesOf } from '@/lib/headings';
import { CATEGORIES } from '@/lib/reference';
import { readText } from '@/lib/texts';

const guideOf = async (params: PageProps<'/docs/[slug]'>['params']) => {
  const { slug } = await params;
  return GUIDES.find((guide) => guide.slug === slug) ?? notFound();
};

export async function generateMetadata({ params }: PageProps<'/docs/[slug]'>): Promise<Metadata> {
  const { slug } = await guideOf(params);
  const t = await getTranslations('guides');
  return pageMetadata({ title: t(`${slug}.title`), description: `${t(`${slug}.about`)}.`, path: guidePath(slug) });
}

/** The guide before or after this one. */
function Neighbor({ guide, next = false }: { guide: Guide; next?: boolean }) {
  const t = useTranslations();
  const Arrow = next ? ArrowRight : ArrowLeft;
  return (
    <Link
      href={guidePath(guide.slug)}
      className={cn(
        'flex lift items-center gap-4 rounded-2xl border p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring',
        next && 'flex-row-reverse text-right sm:col-start-2',
      )}
    >
      <Arrow className='size-4 shrink-0 text-muted-foreground' />
      <span className='min-w-0'>
        <span className='block text-sm text-muted-foreground'>{next ? t('docs.next') : t('docs.back')}</span>
        <span className='block font-heading font-extrabold'>{t(`guides.${guide.slug}.title`)}</span>
      </span>
    </Link>
  );
}

export default async function Page({ params }: PageProps<'/docs/[slug]'>) {
  const guide = await guideOf(params);
  const t = await getTranslations();
  const text = await readText('docs', guide.slug, await getLocale());
  const index = GUIDES.indexOf(guide);
  const [before, after] = [GUIDES[index - 1], GUIDES[index + 1]];
  // The page with all commands is made of them rather than written
  const categories = guide.slug === 'commands' ? Object.entries(CATEGORIES).map(([category, key]) => ({ category, name: t(key) })) : [];

  return (
    <div className='grid gap-12 xl:grid-cols-[minmax(0,1fr)_12rem]'>
      <article className='min-w-0'>
        {/* Its number there, as on that design's home page */}
        {numberOf(guide.slug) && (
          <p className='mb-2 hidden font-mono text-sm text-muted-foreground dex:block'>{t('designs.dex.number', { number: numberOf(guide.slug) ?? '' })}</p>
        )}
        <h1 className='font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t(`guides.${guide.slug}.title`)}</h1>
        <DiscordFonts />
        <GuideText text={text} />
        {categories.map(({ category, name }) => (
          <section key={category} className='text-foreground/80'>
            <h2 id={idOf(name)} className='mt-12 scroll-mt-24 font-heading text-2xl font-extrabold text-foreground'>
              {name}
            </h2>
            <Commands category={category} linked />
          </section>
        ))}
        <nav aria-label={t('docs.moreGuides')} className='mt-16 grid gap-4 border-t pt-8 sm:grid-cols-2'>
          {before && <Neighbor guide={before} />}
          {after && <Neighbor guide={after} next />}
        </nav>
      </article>
      <Contents titles={categories.length > 0 ? categories.map(({ name }) => name) : titlesOf(text)} className='max-xl:hidden' />
    </div>
  );
}
