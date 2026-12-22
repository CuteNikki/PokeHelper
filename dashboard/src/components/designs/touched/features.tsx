import { cn } from 'cn';
import { ArrowRight } from 'lucide-react';
import { type Messages, useTranslations } from 'next-intl';
import Link from 'next/link';

import { Title } from '@/components/designs/touched/hero';
import { CountingChat, RankChat, RoleChat, TicketChat } from '@/components/home/chats';
import { GuessGame } from '@/components/home/guess-game';
import { Pokedex } from '@/components/home/pokedex';
import { Reveal } from '@/components/motion';
import { guideOf, guidePath, type GuideSlug } from '@/lib/docs';

type Demo = keyof Messages['home']['cards'];

const MORE = (['moderation', 'logs', 'giveaways', 'birthdays', 'starboard', 'suggestions', 'temporary-voice', 'reminders'] as const).map(guideOf);

interface FeatureProps {
  demo: Demo;
  guide: GuideSlug;
  /** Its demo is beside its text where there's room. */
  wide?: boolean;
  /** Its demo goes down to the card's edge, as a window that goes on below it. */
  open?: boolean;
  className?: string;
  children: React.ReactNode;
}

function Feature({ demo, guide, wide = false, open = false, className, children }: FeatureProps) {
  const t = useTranslations();
  const title = t(`home.cards.${demo}.title`);
  return (
    <Reveal className={className}>
      <section
        className={cn(
          'flex h-full reveal-item flex-col justify-between gap-8 overflow-hidden rounded-3xl border bg-linear-to-b from-primary/8 to-primary/3 p-5 sm:p-8 dark:from-ring/12 dark:to-ring/5',
          wide && 'lg:grid lg:grid-cols-[2fr_3fr] lg:items-center lg:gap-10',
          open && 'pb-0 sm:pb-0',
        )}
      >
        <div>
          <h3 className='font-heading text-2xl leading-tight font-extrabold text-balance sm:text-3xl'>{title}</h3>
          <p className='mt-2 text-pretty text-muted-foreground'>{t(`home.cards.${demo}.text`)}</p>
          <Link
            href={guidePath(guide)}
            aria-label={t('home.guide', { title })}
            className='mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline dark:text-ring'
          >
            {t('common.readGuide')} <ArrowRight className='size-3.5' />
          </Link>
        </div>
        <div className={cn('min-w-0', open && '*:-mb-px [&_.rounded-2xl]:rounded-b-none')}>{children}</div>
      </section>
    </Reveal>
  );
}

/** What the bot does, with a demo of the biggest features and links to the rest. */
export function Features() {
  const t = useTranslations();
  return (
    <div id='features' className='shell scroll-mt-14 py-20 sm:py-28'>
      <Reveal>
        <Title highlight={t('home.features.highlight')}>{t('home.features.title')}</Title>
      </Reveal>
      <div className='mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12'>
        <Feature demo='guess' guide='guess' wide className='lg:col-span-7'>
          <GuessGame />
        </Feature>
        <Feature demo='counting' guide='counting' open className='lg:col-span-5'>
          <CountingChat start={4} className='h-72' />
        </Feature>
        <Feature demo='leveling' guide='leveling' open className='lg:col-span-5'>
          <RankChat />
        </Feature>
        <Feature demo='pokedex' guide='pokedex' wide className='lg:col-span-7'>
          <Pokedex />
        </Feature>
        <Feature demo='tickets' guide='tickets' open className='lg:col-span-6'>
          <TicketChat start={2} className='h-88' />
        </Feature>
        <Feature demo='roles' guide='role-menus' open className='lg:col-span-6'>
          <RoleChat className='h-88' />
        </Feature>
      </div>

      <Reveal className='mt-16'>
        <h3 className='reveal-item font-heading text-2xl leading-tight font-extrabold sm:text-3xl'>{t('home.more.title')}</h3>
        <p className='mt-2 reveal-item text-pretty text-muted-foreground'>{t('home.more.text')}</p>
        <ul className='mt-6 grid reveal-item grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          {MORE.map(({ slug, icon: Icon }) => (
            <li key={slug}>
              <Link
                href={guidePath(slug)}
                className='flex h-full lift gap-3 rounded-2xl border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring'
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
      </Reveal>
    </div>
  );
}
