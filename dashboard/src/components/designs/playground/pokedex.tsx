'use client';

import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useState } from 'react';

import { Line, Log } from '@/components/designs/playground/log';
import { useTrainer } from '@/components/designs/playground/trainer';
import { CARD_WIDTH, ENTRIES } from '@/components/home/pokedex';
import { Button } from '@/components/ui/button';

/** Looks up a Pokémon, with the picture the bot really sends. */
export function PokedexRoom() {
  const t = useTranslations('designs.playground.pokedex');
  const tDemo = useTranslations('demos.pokedex');
  const locale = useLocale();
  const { play } = useTrainer();
  const [index, setIndex] = useState<number>();
  const card = index === undefined ? undefined : ENTRIES[index][locale];

  return (
    <>
      <Log label={t('log')} count={index ?? -1}>
        {card && index !== undefined ? (
          <div key={index} className='grid gap-4'>
            <Line from='you'>/pokedex {card.name}</Line>
            <Line from='bot' isNew>
              <Image
                src={`/pictures/${locale}/pokedex-${ENTRIES[index].picture}.webp`}
                width={CARD_WIDTH}
                height={card.height}
                alt={tDemo('picture', { name: card.name })}
                className='mt-1 w-full max-w-sm rounded-xl'
              />
            </Line>
          </div>
        ) : (
          <Line from='mira'>{t('ask')}</Line>
        )}
      </Log>
      <div className='flex flex-wrap items-center gap-2 border-t bg-card p-3 sm:p-4'>
        <span className='mr-1 font-mono text-sm text-muted-foreground'>/pokedex</span>
        {ENTRIES.map(({ picture, [locale]: { name } }, entry) => (
          <Button
            key={picture}
            variant='outline'
            size='lg'
            aria-pressed={entry === index}
            className='h-10 px-4 aria-pressed:border-primary aria-pressed:text-primary dark:aria-pressed:border-ring dark:aria-pressed:text-ring'
            onClick={() => {
              if (entry === index) return;
              setIndex(entry);
              play('pokedex');
            }}
          >
            {name}
          </Button>
        ))}
      </div>
    </>
  );
}
