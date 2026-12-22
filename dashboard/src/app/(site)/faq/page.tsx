import { ChevronDown } from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { Prose } from '@/components/site/prose';
import { idOf } from '@/lib/headings';
import { partsOf } from '@/lib/markdown-parts';
import { pageMetadata } from '@/lib/metadata';
import { readText } from '@/lib/texts';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages.faq');
  return pageMetadata({ title: t('title'), description: t('about'), path: '/faq' });
}

export default async function Page() {
  const text = await readText('texts', 'faq', await getLocale());
  const [start] = text.split(/^## /m);
  return (
    <div className='shell grid grid-cols-1 gap-x-16 gap-y-10 py-12 sm:py-20 lg:grid-cols-[2fr_3fr]'>
      <div>
        <Prose text={start} className='text-lg lg:sticky lg:top-26' />
      </div>
      <ul className='space-y-3'>
        {partsOf(text).map(({ title, body }) => (
          <li key={title}>
            <Question title={title} answer={body} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Folded by the browser itself, so searching the page and links to an answer open it. */
function Question({ title, answer }: { title: string; answer: string }) {
  return (
    <details className='group fold rounded-2xl border bg-linear-to-b from-primary/8 to-primary/3 dark:from-ring/12 dark:to-ring/5'>
      <summary className='flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden'>
        <h2 className='font-heading text-lg leading-tight font-extrabold text-balance sm:text-xl'>{title}</h2>
        <ChevronDown
          aria-hidden
          className='size-5 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none dark:text-ring'
        />
      </summary>
      {/* As far from the window's top as its question needs to be in sight too */}
      <div id={idOf(title)} className='scroll-mt-40 px-5 pb-5'>
        <Prose text={answer} className='[&_code]:bg-card [&>:first-child]:mt-0' />
      </div>
    </details>
  );
}
