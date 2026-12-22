'use client';

import { type Locale, useLocale, useTranslations } from 'next-intl';
import { cn } from 'cn';
import Image from 'next/image';

import { useSteps } from '@/components/motion';

/** The Pokémon that are looked up, with their cards as the bot draws them in each language, which aren't all equally tall. */
const ENTRIES = [
  { picture: 'charizard', en: { name: 'Charizard', height: 802 }, de: { name: 'Glurak', height: 802 } },
  { picture: 'lucario', en: { name: 'Lucario', height: 791 }, de: { name: 'Lucario', height: 816 } },
  { picture: 'gardevoir', en: { name: 'Gardevoir', height: 791 }, de: { name: 'Guardevoir', height: 791 } },
];
const CARD_WIDTH = 880;
const EMPTY = 600;
const TYPING = 90;
const REST = 4500;

/** Every entry starts empty and is typed letter by letter, and its picture comes with the last one. */
const framesIn = (locale: Locale) =>
  ENTRIES.flatMap(({ [locale]: { name } }, entry) =>
    Array.from({ length: name.length + 1 }, (_, index) => ({ entry, typed: name.slice(0, index), done: index === name.length })),
  );
const FRAMES = { en: framesIn('en'), de: framesIn('de') };
const durationsOf = (frames: typeof FRAMES.en) => frames.map(({ typed, done }) => (done ? REST : typed ? TYPING : EMPTY));
const DURATIONS = { en: durationsOf(FRAMES.en), de: durationsOf(FRAMES.de) };

/** Discord's input while the command is typed, with its option as a pill and the text cursor in it. */
function CommandInput({ value, typing }: { value: string; typing: boolean }) {
  return (
    <div aria-hidden className="@container font-['gg_sans',var(--font-noto-sans),sans-serif]">
      <div className='flex h-12 items-center gap-2 rounded-xl border border-discord-border bg-discord-chat px-3 text-sm whitespace-nowrap text-discord-text'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
        <img src='/poke-helper.png' alt='' className='size-6 rounded-full' />
        <span className='font-semibold'>/pokedex</span>
        <span className='flex overflow-hidden rounded-sm border border-ring bg-discord-grey/50 leading-6'>
          {/* The option's name, where there's room for it */}
          <span className='hidden bg-discord-code px-1.5 @3xs:block'>pokemon</span>
          <span className='flex items-center px-1.5'>
            {value}
            <span className={cn('h-4 w-px bg-discord-heading', !typing && 'animate-caret motion-reduce:animate-none')} />
          </span>
        </span>
      </div>
    </div>
  );
}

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
      <CommandInput value={typed} typing={!done} />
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
