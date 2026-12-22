import { ArrowRight } from 'lucide-react';
import { type Messages, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { cn } from 'cn';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { DexHome } from '@/components/designs/dex/home';
import { PlannerHome } from '@/components/designs/planner/home';
import { PlaygroundHome } from '@/components/designs/playground/home';
import { ColorfulHome, HorizonHome, PolishedHome } from '@/components/designs/touched/homes';
import { CountingChat, GeneralChat, RankChat, RoleChat, TicketChat } from '@/components/home/chats';
import { GuessGame } from '@/components/home/guess-game';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { Pokedex } from '@/components/home/pokedex';
import { Setup } from '@/components/home/setup';
import { Showcase, ShowcaseSkeleton } from '@/components/home/showcase';
import { Reveal } from '@/components/motion';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { Button } from '@/components/ui/button';
import { currentDesign } from '@/lib/current-design';
import type { Design } from '@/lib/designs';
import { guideOf, guidePath, type GuideSlug } from '@/lib/docs';
import { order } from '@/lib/order';
import { pageMetadata } from '@/lib/metadata';

const MORE = (['moderation', 'logs', 'giveaways', 'birthdays', 'starboard', 'suggestions', 'temporary-voice', 'reminders'] as const).map(guideOf);

const BIG = 'h-12 rounded-xl px-6 text-base';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta');
  return pageMetadata({ description: t('description'), path: '/' });
}

function Buttons({ outline }: { outline: string }) {
  const t = useTranslations('common');
  return (
    <div className='flex flex-wrap gap-3'>
      <Button asChild className={BIG}>
        <a href='/invite'>{t('addToDiscord')}</a>
      </Button>
      <Button asChild variant='outline' className={cn(BIG, outline)}>
        <Link href='/docs'>{t('readGuides')}</Link>
      </Button>
    </div>
  );
}

function Title({ children, highlight }: { children: React.ReactNode; highlight: string }) {
  return (
    <h2 className='reveal-item font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl'>
      {children} <span className='block text-primary dark:text-ring'>{highlight}</span>
    </h2>
  );
}

/** A feature with a demo of it, beside its text where the card is wide enough for both. */
function Feature({
  demo,
  guide,
  wide = false,
  className,
  children,
}: {
  /** Where its texts are, in the messages under `home.cards`. */
  demo: keyof Messages['home']['cards'];
  guide: GuideSlug;
  wide?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  const title = t(`home.cards.${demo}.title`);
  return (
    <Reveal className={className}>
      <section
        className={cn(
          'flex h-full reveal-item flex-col gap-8 overflow-hidden rounded-3xl border bg-muted/40 p-5 sm:p-8',
          wide && 'lg:grid lg:grid-cols-[2fr_3fr] lg:items-center lg:gap-10',
        )}
      >
        <div>
          <h3 className='font-heading text-2xl leading-tight font-extrabold sm:text-3xl'>{title}</h3>
          <p className='mt-2 text-pretty text-muted-foreground'>{t(`home.cards.${demo}.text`)}</p>
          <Link
            href={guidePath(guide)}
            aria-label={t('home.guide', { title })}
            className='mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline dark:text-ring'
          >
            {t('common.readGuide')} <ArrowRight className='size-3.5' />
          </Link>
        </div>
        <div className='my-auto min-w-0'>{children}</div>
      </section>
    </Reveal>
  );
}

function CurrentHome() {
  const t = useTranslations();
  const showcaseTitle = <Title highlight={t('home.showcase.highlight')}>{t('home.showcase.title')}</Title>;
  return (
    <>
      <DiscordFonts />
      {/* Up to the top, under the header, which lets it through */}
      <section className='relative isolate -mt-14 flex min-h-svh items-center pt-14'>
        <Landscape />
        <div className='shell grid items-center gap-x-16 gap-y-40 py-16 pb-32 lg:grid-cols-[6fr_5fr] lg:py-10'>
          <div>
            <h1 className='reveal-title font-heading text-5xl leading-[1.02] font-black tracking-tight text-balance sm:text-6xl xl:text-7xl' style={order(0)}>
              {t.rich('home.title', { mark: (text) => <span className='text-primary dark:text-ring'>{text}</span> })}
            </h1>
            <p className='mt-6 max-w-lg reveal-load text-lg text-pretty text-foreground/75 sm:text-xl' style={order(1)}>
              {t('home.subtitle')}
            </p>
            <div className='mt-8 reveal-load' style={order(2)}>
              <Buttons outline='bg-background/60 backdrop-blur-sm' />
            </div>
          </div>
          <div className='relative reveal-load lg:mt-28' style={order(3)}>
            <PeekingMascot className='absolute right-8 bottom-full w-36 sm:right-14' />
            <GeneralChat />
          </div>
        </div>
      </section>

      <Suspense fallback={<ShowcaseSkeleton title={showcaseTitle} />}>
        <Showcase title={showcaseTitle} />
      </Suspense>

      <div id='features' className='shell scroll-mt-14 py-20 sm:py-28'>
        <Reveal>
          <Title highlight={t('home.features.highlight')}>{t('home.features.title')}</Title>
        </Reveal>
        <div className='mt-12 grid gap-5 lg:grid-cols-12'>
          <Feature demo='guess' guide='guess' className='lg:col-span-7'>
            <GuessGame />
          </Feature>
          <Feature demo='counting' guide='counting' className='lg:col-span-5'>
            <CountingChat />
          </Feature>
          <Feature demo='leveling' guide='leveling' className='lg:col-span-5'>
            <RankChat />
          </Feature>
          <Feature demo='pokedex' guide='pokedex' wide className='lg:col-span-7'>
            <Pokedex />
          </Feature>
          <Feature demo='tickets' guide='tickets' className='lg:col-span-6'>
            <TicketChat />
          </Feature>
          <Feature demo='roles' guide='role-menus' className='lg:col-span-6'>
            <RoleChat />
          </Feature>
        </div>

        {/* The rest, as one more card of the same kind, each leading to its guide */}
        <Reveal className='mt-5'>
          <section className='reveal-item rounded-3xl border bg-muted/40 p-5 sm:p-8'>
            <h3 className='font-heading text-2xl leading-tight font-extrabold sm:text-3xl'>{t('home.more.title')}</h3>
            <p className='mt-2 text-pretty text-muted-foreground'>{t('home.more.text')}</p>
            <ul className='mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
              {MORE.map(({ slug, icon: Icon }) => (
                <li key={slug}>
                  <Link
                    href={guidePath(slug)}
                    className='flex h-full lift gap-3 rounded-2xl border bg-background p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring'
                  >
                    <Icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring' />
                    <span className='min-w-0'>
                      <span className='block font-heading font-extrabold'>{t(`guides.${slug}.title`)}</span>
                      <span className='mt-1 block text-sm text-pretty text-muted-foreground'>{t(`guides.${slug}.about`)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </Reveal>
      </div>

      <div id='setup' className='scroll-mt-14 border-y bg-muted/30 py-20 sm:py-28'>
        <Reveal className='shell'>
          <Title highlight={t('home.setup.highlight')}>{t('home.setup.title')}</Title>
          <div className='mt-12 reveal-item' style={order(1)}>
            <Setup />
          </div>
        </Reveal>
      </div>

      <Reveal className='shell py-20 sm:py-28'>
        {/* Clipped, not hidden: a hidden overflow can be scrolled, and the mascot's lower part, cut off below its edge, would be scrolled into view */}
        <div className='relative reveal-item overflow-clip rounded-3xl bg-linear-to-br from-[#2c3aa5] to-[#4f74e8] px-6 pt-12 pb-40 text-white sm:p-16 sm:pb-16'>
          <h2 className='max-w-xl font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl'>{t('home.end.title')}</h2>
          <p className='mt-4 mb-8 max-w-md text-lg text-white/85'>{t('home.end.text')}</p>
          <Button asChild className={cn(BIG, 'bg-white text-[#2c3aa5] hover:bg-white/90')}>
            <a href='/invite'>{t('common.addToDiscord')}</a>
          </Button>
          <PeekingMascot className='absolute right-1/2 bottom-0 translate-x-1/2 sm:right-16 sm:translate-x-0 lg:right-28' />
        </div>
      </Reveal>
    </>
  );
}

/** The home page of each design. */
const HOMES: Record<Design, React.ComponentType | (() => Promise<React.ReactNode>)> = {
  current: CurrentHome,
  polished: PolishedHome,
  horizon: HorizonHome,
  colorful: ColorfulHome,
  playground: PlaygroundHome,
  planner: PlannerHome,
  dex: DexHome,
};

export default async function Page() {
  const Home = HOMES[await currentDesign()];
  return <Home />;
}
