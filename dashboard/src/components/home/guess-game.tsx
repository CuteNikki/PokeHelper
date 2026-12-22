'use client';

import { useLocale, useTranslations } from 'next-intl';
import { cn } from 'cn';
import Image from 'next/image';
import { useState } from 'react';

import type { Reaction } from '@/components/scene/lively-mascot';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** The Pokémon to guess. Their name counts in any of the languages, like in the bot. */
const POKEMON = [
  { picture: 'gengar', names: { en: 'Gengar', de: 'Gengar' } },
  { picture: 'snorlax', names: { en: 'Snorlax', de: 'Relaxo' } },
  { picture: 'eevee', names: { en: 'Eevee', de: 'Evoli' } },
  { picture: 'lapras', names: { en: 'Lapras', de: 'Lapras' } },
  { picture: 'lucario', names: { en: 'Lucario', de: 'Lucario' } },
];

/** How a game is going: still guessing, or over, with or without the answer. */
type State = 'open' | 'solved' | 'gaveUp';

/** The bot's guessing game, to play right here. */
export function GuessGame() {
  const t = useTranslations('demos.guess');
  const locale = useLocale();
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<State>('open');
  const [guess, setGuess] = useState('');
  const [wrong, setWrong] = useState<string>();
  const [reaction, setReaction] = useState<Reaction>();
  const { names, picture } = POKEMON[index];
  const name = names[locale];
  const over = state !== 'open';

  const submit = (event: React.SubmitEvent) => {
    event.preventDefault();
    if (over) {
      setIndex((index + 1) % POKEMON.length);
      setState('open');
      setWrong(undefined);
      setGuess('');
      return;
    }
    const answer = guess.trim();
    if (!answer) return;
    const right = Object.values(names).some((accepted) => accepted.toLowerCase() === answer.toLowerCase());
    if (right) setState('solved');
    else setWrong(answer);
    setReaction({ move: right ? 'hop' : 'shake' });
    setGuess('');
  };

  return (
    <form onSubmit={submit} className='mx-auto grid w-full max-w-sm gap-4'>
      <div className='relative aspect-square w-full overflow-hidden rounded-2xl shadow-xl shadow-primary/10'>
        <Image src={`/pictures/guess-${picture}-hidden.webp`} fill sizes='24rem' alt={t('silhouette')} />
        <Image
          key={picture}
          src={`/pictures/guess-${picture}.webp`}
          fill
          sizes='24rem'
          alt={over ? name : ''}
          className={cn('transition duration-700 motion-reduce:transition-none', !over && 'opacity-0')}
        />
      </div>
      {/* The mascot says how it's going, looking over the row below it */}
      <div className='-mb-4 flex items-center gap-3 pl-2'>
        <PeekingMascot reaction={reaction} className='w-18 shrink-0' />
        <p role='status' className='min-w-0 rounded-2xl rounded-bl-sm border bg-background px-3 py-1.5 text-sm wrap-anywhere text-muted-foreground'>
          {/* Two lines are as tall as the mascot, so nothing moves */}
          <span className='line-clamp-2'>
            {state === 'solved' && <strong className='text-foreground'>{t('solved', { name })}</strong>}
            {state === 'gaveUp' && <strong className='text-foreground'>{t('gaveUp', { name })}</strong>}
            {!over && (wrong ? t('wrong', { name: wrong.slice(0, 20) }) : t('ask'))}
          </span>
        </p>
      </div>
      <div className='flex gap-2'>
        {over ? (
          <Button size='lg' className='flex-1'>
            {t('again')}
          </Button>
        ) : (
          <>
            <Input
              value={guess}
              onChange={(event) => setGuess(event.target.value)}
              aria-label={t('label')}
              placeholder={t('name')}
              maxLength={20}
              className='h-9 bg-background'
            />
            <Button size='lg'>{t('guess')}</Button>
            <Button type='button' size='lg' variant='outline' onClick={() => setState('gaveUp')}>
              {t('giveUp')}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
