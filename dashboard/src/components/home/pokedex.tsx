'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Search } from 'lucide-react';
import Image from 'next/image';

import { useSteps } from '@/components/motion';

const ENTRIES = ['Charizard', 'Lucario', 'Gardevoir'];
const TYPING = 90;
const REST = 4500;

/** Every entry is typed letter by letter, and its picture comes with the last one. */
const FRAMES = ENTRIES.flatMap((name, entry) =>
  Array.from(name, (_, index) => ({
    entry,
    typed: name.slice(0, index + 1),
    done: index === name.length - 1,
    time: index === name.length - 1 ? REST : TYPING,
  })),
);
const DURATIONS = FRAMES.map(({ time }) => time);

/** Looks up one Pokémon after another, with the pictures the bot really sends. */
export function Pokedex() {
  const t = useTranslations('demos.pokedex');
  const { ref, step, round } = useSteps<HTMLDivElement>(DURATIONS);
  const { entry, typed, done } = FRAMES[step];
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
        {ENTRIES.map((name, index) => (
          <Image
            key={name}
            src={`/pictures/pokedex-${name.toLowerCase()}.webp`}
            width={880}
            height={802}
            alt={t('picture', { name })}
            aria-hidden={index !== shown}
            className={cn(
              'w-full rounded-2xl shadow-xl shadow-primary/10 transition duration-500 [grid-area:1/1] motion-reduce:transition-none',
              index !== shown && 'scale-97 opacity-0',
            )}
          />
        ))}
      </div>
    </div>
  );
}
