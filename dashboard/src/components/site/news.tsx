import { Activity, ArrowRight, type LucideIcon, Sparkles, Trophy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { cn } from 'cn';

import { InlineProse, Prose } from '@/components/site/prose';
import { type NewsCard, newsOf } from '@/lib/changelog';
import { GUIDES, guidePath } from '@/lib/docs';
import { idOf } from '@/lib/headings';
import { plain } from '@/lib/markdown-parts';

const ICONS: Record<string, LucideIcon> = {
  ...Object.fromEntries(GUIDES.map(({ slug, icon }) => [guidePath(slug), icon])),
  '/leaderboard': Trophy,
  '/status': Activity,
};

/** Paragraphs in a box, which has its own space around them. */
const BOXED = '[&>:first-child]:mt-0';

function Card({ card: { title, text, about, isWide } }: { card: NewsCard }) {
  const t = useTranslations();
  const Icon = (about && ICONS[about]) || Sparkles;
  // The guide has its own link below, which is easier to see than a title that is one
  const guide = title && about?.startsWith('/docs/') && title.includes(`](${about})`) ? about : null;
  const name = title && (guide ? plain(title) : title);
  return (
    <li
      className={cn(
        'flex gap-4 rounded-2xl border bg-linear-to-b from-primary/8 to-primary/3 p-5 sm:p-6 dark:from-ring/12 dark:to-ring/5',
        isWide && 'md:col-span-2',
      )}
    >
      <span aria-hidden className='grid size-10 shrink-0 place-items-center rounded-xl border bg-card text-primary max-sm:hidden dark:text-ring'>
        <Icon className='size-5' />
      </span>
      <div className='flex min-w-0 flex-1 flex-col items-start'>
        {name && (
          <h3 className='mb-2 flex items-center gap-2.5 font-heading text-xl leading-tight font-extrabold text-balance sm:min-h-10'>
            <Icon aria-hidden className='size-5 shrink-0 text-primary sm:hidden dark:text-ring' />
            <span className='min-w-0'>
              <InlineProse text={name} />
            </span>
          </h3>
        )}
        <Prose text={text} className={cn(BOXED, 'max-w-3xl [&_code]:bg-card')} />
        {guide && (
          <Link
            href={guide}
            aria-label={t('home.guide', { title: plain(title ?? '') })}
            className='mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium text-primary underline-offset-4 hover:underline dark:text-ring'
          >
            {t('common.readGuide')} <ArrowRight className='size-3.5' />
          </Link>
        )}
      </div>
    </li>
  );
}

/** A day of the changelog: what's new on cards, and smaller changes as lines below them. */
export function NewsDay({ title, body }: { title: string; body: string }) {
  const { cards, notes } = newsOf(body);
  return (
    <section className='mt-14'>
      <h2 id={idOf(title)} className='scroll-mt-24 font-heading text-2xl font-extrabold sm:text-3xl'>
        {title}
      </h2>
      {cards.length > 0 && (
        <ul className='mt-5 grid grid-cols-1 gap-4 md:grid-cols-2'>
          {cards.map((card) => (
            <Card key={`${card.title}${card.text}`} card={card} />
          ))}
        </ul>
      )}
      {notes.length > 0 && (
        <ul className='mt-5 max-w-3xl space-y-4 border-l-2 pl-5 sm:ml-6'>
          {notes.map((note) => (
            <li key={note}>
              <Prose text={note} className={BOXED} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
