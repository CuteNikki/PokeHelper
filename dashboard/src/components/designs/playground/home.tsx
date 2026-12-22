import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { Suspense } from 'react';
import Link from 'next/link';

import { EndTitle } from '@/components/designs/playground/end';
import { Stage } from '@/components/designs/playground/stage';
import { TrainerProvider } from '@/components/designs/playground/trainer';
import { Setup } from '@/components/home/setup';
import { Showcase, ShowcaseSkeleton } from '@/components/home/showcase';
import { Reveal } from '@/components/motion';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { DiscordView } from '@/components/site/discord-view';
import { Button } from '@/components/ui/button';
import type { DiscordViewName } from '@/lib/discord-messages';
import { FEATURES, guidePath, type GuideSlug } from '@/lib/docs';
import { order } from '@/lib/order';

const BIG = 'h-12 rounded-xl px-6 text-base';

/** Real messages of features without a room, in columns that are about equally tall. */
const MESSAGES: { slug: GuideSlug; view: DiscordViewName }[][] = [
  [
    { slug: 'starboard', view: 'starboard' },
    { slug: 'away', view: 'away' },
  ],
  [
    { slug: 'giveaways', view: 'giveaway' },
    { slug: 'birthdays', view: 'birthday' },
  ],
  [
    { slug: 'suggestions', view: 'suggestion' },
    { slug: 'friend-codes', view: 'friend-codes' },
  ],
];

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className='max-w-3xl reveal-item font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl'>{children}</h2>;
}

/** The home page of the Playground design: the bot to try right there, before anything is said about it. */
export function PlaygroundHome() {
  const t = useTranslations();
  const showcaseTitle = <Title>{t('designs.playground.showcase')}</Title>;
  return (
    <TrainerProvider>
      <DiscordFonts />
      {/* Up to the top, under the header */}
      <section className='canvas relative isolate -mt-14 pt-14'>
        <Landscape />
        <div className='shell py-10 sm:pb-24'>
          <div className='grid items-end gap-x-12 gap-y-6 lg:grid-cols-[6fr_5fr]'>
            <h1 className='reveal-title font-heading text-5xl leading-[1.02] font-black tracking-tight text-balance sm:text-6xl' style={order(0)}>
              {t('designs.playground.title')}
            </h1>
            <div className='relative reveal-load lg:pr-44' style={order(1)}>
              <p className='text-lg text-pretty text-muted-foreground'>{t('designs.playground.subtitle')}</p>
              <div className='mt-5 flex flex-wrap gap-3 lg:mb-2'>
                <Button asChild className={BIG}>
                  <a href='/invite'>{t('common.addToDiscord')}</a>
                </Button>
              </div>
              {/* Looks over the edge of the stage below */}
              <PeekingMascot className='absolute right-6 -bottom-8 max-lg:hidden' />
            </div>
          </div>
          <div className='mt-8 reveal-load' style={order(2)}>
            <Stage />
          </div>
        </div>
      </section>

      <Reveal className='shell py-20 sm:py-28'>
        <Title>{t('designs.playground.more.title')}</Title>
        <p className='mt-4 max-w-2xl reveal-item text-lg text-pretty text-muted-foreground' style={order(1)}>
          {t('designs.playground.more.text')}
        </p>
        <div className='mt-12 grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-3'>
          {MESSAGES.map((column, index) => (
            <ul key={index} className='grid reveal-item grid-cols-1 gap-5 md:last:max-xl:col-span-2 md:last:max-xl:grid-cols-2' style={order(index + 2)}>
              {column.map(({ slug, view }) => (
                <li key={slug} className='overflow-hidden rounded-3xl border bg-muted/50'>
                  <Link
                    href={guidePath(slug)}
                    className='group flex items-center justify-between gap-3 px-5 pt-5 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
                  >
                    <h3>
                      <span className='block font-heading text-xl font-extrabold'>{t(`guides.${slug}.title`)}</span>
                      <span className='block text-sm text-muted-foreground'>{t(`guides.${slug}.about`)}</span>
                    </h3>
                    <ArrowRight className='size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1 motion-reduce:transition-none dark:text-ring' />
                  </Link>
                  {/* Only to look at */}
                  <div inert className='border-t bg-discord-chat'>
                    <DiscordView name={view} />
                  </div>
                </li>
              ))}
            </ul>
          ))}
        </div>

        <dl className='mt-14 grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-5'>
          {FEATURES.map(({ label, guides }) => (
            <div key={label} className='reveal-item'>
              <dt className='font-heading text-lg font-extrabold'>{t(`docs.groups.${label}`)}</dt>
              <dd>
                <ul className='mt-2 grid justify-items-start gap-0.5'>
                  {guides.map(({ slug }) => (
                    <li key={slug}>
                      <Link
                        href={guidePath(slug)}
                        className='inline-block rounded-sm py-0.5 text-muted-foreground underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-ring'
                      >
                        {t(`guides.${slug}.title`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <div id='setup' className='scroll-mt-14 bg-muted/60 py-20 sm:py-28'>
        <Reveal className='shell'>
          <Title>{t('designs.playground.setup')}</Title>
          <div className='mt-12 reveal-item' style={order(1)}>
            <Setup />
          </div>
        </Reveal>
      </div>

      <Suspense fallback={<ShowcaseSkeleton title={showcaseTitle} />}>
        <Showcase title={showcaseTitle} />
      </Suspense>

      <div className='canvas relative mt-20 overflow-clip bg-canvas sm:mt-28'>
        <div className='relative shell pt-16 pb-48 sm:py-24'>
          <EndTitle />
          <Button asChild className={`mt-8 ${BIG}`}>
            <a href='/invite'>{t('common.addToDiscord')}</a>
          </Button>
          <PeekingMascot className='absolute right-1/2 bottom-0 translate-x-1/2 sm:right-16 sm:w-44 sm:translate-x-0' />
        </div>
      </div>
    </TrainerProvider>
  );
}
