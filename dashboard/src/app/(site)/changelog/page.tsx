import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { monthsOf, titlesOf } from '@/lib/headings';
import { highlightsOf, partsOf } from '@/lib/markdown-parts';
import { pageMetadata } from '@/lib/metadata';
import { readText } from '@/lib/texts';
import { Contents } from '@/components/site/contents';
import { NewsDay } from '@/components/site/news';
import { Prose } from '@/components/site/prose';

export async function generateMetadata(): Promise<Metadata> {
  const [t, text] = await Promise.all([getTranslations('pages.changelog'), readText('texts', 'changelog', await getLocale())]);
  const [{ title, body }] = partsOf(text);
  return pageMetadata({ title: t('title'), description: t('about'), now: `${title}: ${highlightsOf(body).join(' · ')}`, path: '/changelog' });
}

export default async function Page() {
  const text = await readText('texts', 'changelog', await getLocale());
  const titles = titlesOf(text);
  const [start] = text.split(/^## /m);
  return (
    <div className='shell grid gap-16 py-12 sm:py-20 lg:grid-cols-[14rem_minmax(0,1fr)]'>
      {/* It grows by the day, so its days are listed under months that fold */}
      <Contents titles={titles} groups={monthsOf(titles)} className='max-lg:hidden' />
      <article className='min-w-0'>
        <Prose text={start} />
        {partsOf(text).map((part) => (
          <NewsDay key={part.title} {...part} />
        ))}
      </article>
    </div>
  );
}
