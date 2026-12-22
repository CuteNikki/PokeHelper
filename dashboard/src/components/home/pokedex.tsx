'use client';

import { type Locale, useLocale, useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Search } from 'lucide-react';
import Image from 'next/image';

import { useSteps } from '@/components/motion';

/** The Pokémon that are looked up, with their cards as the bot draws them in each language, which aren't all equally tall. */
export const ENTRIES = [
  { picture: 'charizard', en: { name: 'Charizard', height: 802 }, de: { name: 'Glurak', height: 802 } },
  { picture: 'lucario', en: { name: 'Lucario', height: 791 }, de: { name: 'Lucario', height: 816 } },
  { picture: 'gardevoir', en: { name: 'Gardevoir', height: 791 }, de: { name: 'Guardevoir', height: 791 } },
];
export const CARD_WIDTH = 880;
const TYPING = 90;
const REST = 4500;

/** Every entry is typed letter by letter, and its picture comes with the last one. */
const framesIn = (locale: Locale) =>
  ENTRIES.flatMap(({ [locale]: { name } }, entry) =>
    Array.from(name, (_, index) => ({ entry, typed: name.slice(0, index + 1), done: index === name.length - 1 })),
  );
const FRAMES = { en: framesIn('en'), de: framesIn('de') };
const durationsOf = (frames: typeof FRAMES.en) => frames.map(({ done }) => (done ? REST : TYPING));
const DURATIONS = { en: durationsOf(FRAMES.en), de: durationsOf(FRAMES.de) };

/** Looks up one Pokémon after another, with the pictures the bot really sends. */
export function Pokedex() {
  const t = useTranslations('demos.pokedex');
  const locale = useLocale();
  const { ref, step, round } = useSteps<HTMLDivElement>(DURATIONS[locale]);
  const { entry, typed, done } = FRAMES[locale][step];
  // The one before stays until the new name is written
  const before = entry === 0 ? (round === 0 ? 0 : ENTRIES.length - 1) : entry - 1;
  const shown = done ? entry : before;

  return (
    <div ref={ref}>
      <div aria-hidden className='flex h-12 items-center gap-2 rounded-xl border bg-background px-4 text-sm shadow-sm'>
        <Search className='size-4 text-muted-foreground' />
        <span className='text-muted-foreground'>/pokedex</span>
        <span className='font-medium'>{typed}</span>
        <span className={cn('h-5 w-px bg-foreground', done && 'animate-pulse')} />
      </div>
      <div className='mt-4 grid'>
        {ENTRIES.map(({ picture, [locale]: card }, index) => (
          <Image
            key={picture}
            src={`/pictures/${locale}/pokedex-${picture}.webp`}
            width={CARD_WIDTH}
            height={card.height}
            alt={t('picture', { name: card.name })}
            aria-hidden={index !== shown}
            className={cn('w-full rounded-2xl transition duration-500 [grid-area:1/1] motion-reduce:transition-none', index !== shown && 'scale-97 opacity-0')}
          />
        ))}
      </div>
    </div>
  );
}
