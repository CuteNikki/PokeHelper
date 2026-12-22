import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

import { Planner } from '@/components/designs/planner/planner';
import { previewOf } from '@/components/designs/previews';
import { GuideVideo } from '@/components/docs/guide-video';
import { Showcase, ShowcaseSkeleton } from '@/components/home/showcase';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { Prose } from '@/components/site/prose';
import { Button } from '@/components/ui/button';
import { FEATURES, guidePath } from '@/lib/docs';
import { PICKABLE } from '@/lib/picks';
import { readText } from '@/lib/texts';

const STEPS = ['add', 'open', 'turnOn'] as const;

const Title = ({ children }: { children: React.ReactNode }) => (
  <h2 className='font-heading text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl'>{children}</h2>
);

/** The answers most people look for before adding a bot, from the FAQ, folded up. */
async function Questions() {
  const text = await readText('texts', 'faq', await getLocale());
  const questions = text
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const end = part.indexOf('\n');
      return { question: part.slice(0, end), answer: part.slice(end).trim() };
    });
  return (
    <div className='divide-y border-y'>
      {questions.map(({ question, answer }) => (
        <details key={question} className='group'>
          <summary className='flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-4 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden'>
            {question}
            <ChevronDown className='size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none' />
          </summary>
          <Prose text={answer} className='pb-5 [&>p]:mt-0' />
        </details>
      ))}
    </div>
  );
}

/** What the bot brings along without being picked. */
function Included() {
  const t = useTranslations();
  return (
    <section className='mt-12 flex flex-wrap items-baseline gap-x-10 gap-y-3 rounded-xl border bg-card p-5'>
      <div>
        <h2 className='text-lg font-semibold'>{t('designs.planner.included.title')}</h2>
        <p className='text-sm text-muted-foreground'>{t('designs.planner.included.text')}</p>
      </div>
      <ul className='flex flex-1 flex-wrap gap-x-6 gap-y-2'>
        {FEATURES.flatMap(({ guides }) => guides)
          .filter(({ slug }) => !PICKABLE.some((entry) => entry.slug === slug))
          .map(({ slug, icon: Icon }) => (
            <li key={slug}>
              <Link
                href={guidePath(slug)}
                className='flex items-center gap-2 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring'
              >
                <Icon className='size-4 text-muted-foreground' />
                {t(`guides.${slug}.title`)}
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}

/** The home page of the Planner design: what a server needs to pick right there, which the dashboard then goes on with. */
export async function PlannerHome() {
  const t = await getTranslations();
  const showcaseTitle = <Title>{t('designs.planner.showcase')}</Title>;
  const previews = Object.fromEntries(PICKABLE.map(({ slug }) => [slug, previewOf(slug, t(`guides.${slug}.title`))]));
  return (
    <>
      <DiscordFonts />
      <div className='border-b bg-canvas'>
        <div className='shell pt-12 pb-16 sm:pb-20'>
          <h1 className='font-heading text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl'>{t('designs.planner.title')}</h1>
          <p className='mt-4 max-w-4xl text-lg text-pretty text-muted-foreground'>{t('designs.planner.subtitle')}</p>
          <div className='mt-8'>
            <Planner previews={previews} />
          </div>
          <Included />
        </div>
      </div>

      <div id='setup' className='shell scroll-mt-14 py-20 sm:py-28'>
        <Title>{t('designs.planner.next.title')}</Title>
        <div className='mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16'>
          <ol className='grid gap-8'>
            {STEPS.map((step, index) => (
              <li key={step} className='flex gap-4'>
                <span className='grid size-8 shrink-0 place-items-center rounded-full border font-medium tabular-nums'>{index + 1}</span>
                <div>
                  <h3 className='text-lg leading-8 font-semibold'>{t(`designs.planner.next.steps.${step}.title`)}</h3>
                  <p className='text-pretty text-muted-foreground'>{t(`designs.planner.next.steps.${step}.text`)}</p>
                </div>
              </li>
            ))}
          </ol>
          <GuideVideo
            base={process.env.GUIDES_URL ?? '/guides'}
            name='welcome'
            label={t('designs.planner.next.video')}
            className='rounded-xl border shadow-xl shadow-primary/5 dark:shadow-black/30'
          />
        </div>
      </div>

      <div className='border-t py-20 sm:py-28'>
        <div className='shell grid grid-cols-1 gap-x-16 gap-y-8 lg:grid-cols-[2fr_3fr]'>
          <Title>{t('designs.planner.questions')}</Title>
          <Questions />
        </div>
      </div>

      <div className='border-t pb-20 sm:pb-28'>
        <Suspense fallback={<ShowcaseSkeleton title={showcaseTitle} />}>
          <Showcase title={showcaseTitle} />
        </Suspense>
        <div className='shell mt-20'>
          <div className='flex flex-wrap items-center justify-between gap-6 rounded-xl border bg-canvas p-6 sm:p-10'>
            <div>
              <Title>{t('designs.planner.end.title')}</Title>
              <p className='mt-2 text-lg text-muted-foreground'>{t('designs.planner.end.text')}</p>
            </div>
            <Button asChild className='h-12 px-6 text-base'>
              <a href='/invite'>{t('common.addToDiscord')}</a>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
