'use client';

import { cn } from 'cn';
import { ArrowRight, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Tabs } from 'radix-ui';

import { CountingRoom } from '@/components/designs/playground/counting';
import { Initial } from '@/components/designs/playground/log';
import { PokedexRoom } from '@/components/designs/playground/pokedex';
import { RolesRoom } from '@/components/designs/playground/roles';
import { TicketsRoom } from '@/components/designs/playground/tickets';
import { type Room, ROOMS, useTrainer } from '@/components/designs/playground/trainer';
import { WelcomeRoom } from '@/components/designs/playground/welcome';
import { GuessGame } from '@/components/home/guess-game';
import { guideOf, guidePath, type GuideSlug } from '@/lib/docs';

/** The guide of what each room shows, which also gives it its icon. */
const GUIDES: Record<Room, GuideSlug> = {
  welcome: 'welcome',
  guess: 'guess',
  counting: 'counting',
  roles: 'role-menus',
  pokedex: 'pokedex',
  tickets: 'tickets',
};

function GuessRoom() {
  const { play } = useTrainer();
  return (
    <div className='grid min-h-0 flex-1 place-items-center overflow-y-auto p-4'>
      <GuessGame onSolved={() => play('guess')} className='max-w-72' />
    </div>
  );
}

const CONTENT: Record<Room, React.ComponentType> = {
  welcome: WelcomeRoom,
  guess: GuessRoom,
  counting: CountingRoom,
  roles: RolesRoom,
  pokedex: PokedexRoom,
  tickets: TicketsRoom,
};

/** Who plays: their name, level and how far the next one is. */
function TrainerCard({ className }: { className?: string }) {
  const t = useTranslations('designs.playground');
  const { name, color, level, progress } = useTrainer();
  const you = name || t('you');
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <Initial name={you} className='size-11 text-xl' />
      <div className='min-w-0 flex-1'>
        <p className='flex items-baseline justify-between gap-2'>
          <span className='truncate font-medium' style={{ color }}>
            {you}
          </span>
          {/* Pops when the level goes up */}
          <span key={level} role='status' className={cn('shrink-0 text-sm font-medium tabular-nums', level > 0 && 'animate-pop motion-reduce:animate-none')}>
            {t('level', { level })}
          </span>
        </p>
        <div aria-hidden className='mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted'>
          <div
            className='h-full w-full origin-left rounded-full bg-sun transition-transform duration-700 ease-out motion-reduce:transition-none'
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      </div>
    </div>
  );
}

/** A small server to walk around in. Each room is one of the bot's features to try, and trying gives XP, like chatting does. */
export function Stage() {
  const t = useTranslations('designs.playground');
  const tGuides = useTranslations('guides');
  const { done } = useTrainer();

  return (
    <Tabs.Root
      defaultValue={ROOMS[0]}
      orientation='vertical'
      className='off-canvas grid overflow-hidden rounded-3xl bg-card shadow-2xl shadow-black/25 lg:h-[clamp(30rem,100svh-21rem,42rem)] lg:grid-cols-[18rem_minmax(0,1fr)]'
    >
      <div className='flex min-w-0 flex-col border-b bg-muted/60 lg:border-r lg:border-b-0'>
        <Tabs.List aria-label={t('rooms')} className='flex gap-1 p-3 max-lg:snap-x max-lg:scrollbar-none max-lg:overflow-x-auto lg:flex-1 lg:flex-col lg:p-4'>
          {ROOMS.map((room) => {
            const { icon: Icon } = guideOf(GUIDES[room]);
            return (
              <Tabs.Trigger
                key={room}
                value={room}
                className='flex min-h-11 shrink-0 snap-start items-center gap-3 rounded-xl px-3 text-left font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:bg-primary data-[state=active]:text-primary-foreground lg:min-h-12'
              >
                <Icon className='size-5 shrink-0' />
                <span className='flex-1'>{t(`${room}.name`)}</span>
                {/* Its place is always kept, so nothing moves when it's done */}
                <Check aria-label={t('done')} aria-hidden={!done.has(room)} className={cn('size-4 shrink-0 max-lg:-ml-1', !done.has(room) && 'opacity-0')} />
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>
        <div className='border-t p-4'>
          <TrainerCard />
          <p className='mt-2 text-xs text-muted-foreground max-lg:hidden'>{t('goal', { done: done.size, count: ROOMS.length })}</p>
        </div>
      </div>

      {ROOMS.map((room) => {
        const Content = CONTENT[room];
        return (
          // Kept when another one is opened, with what was done in it
          <Tabs.Content
            key={room}
            value={room}
            forceMount
            className='flex h-136 min-h-0 min-w-0 flex-col outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[state=inactive]:hidden lg:h-auto'
          >
            <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b px-4 py-3.5 sm:px-5'>
              <h2 className='text-pretty'>
                <span className='font-heading text-lg font-extrabold'>{t(`${room}.name`)}</span>
                <span className='block text-sm text-muted-foreground'>{t(`${room}.about`)}</span>
              </h2>
              <Link
                href={guidePath(GUIDES[room])}
                aria-label={`${t('how')}: ${tGuides(`${GUIDES[room]}.title`)}`}
                className='inline-flex items-center gap-1 rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring dark:text-ring'
              >
                {t('how')} <ArrowRight className='size-3.5' />
              </Link>
            </div>
            <Content />
          </Tabs.Content>
        );
      })}
    </Tabs.Root>
  );
}
