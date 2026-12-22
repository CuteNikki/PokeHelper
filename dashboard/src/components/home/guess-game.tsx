'use client';

import { useLocale, useTranslations } from 'next-intl';
import { cn } from 'cn';
import Image from 'next/image';
import { useState } from 'react';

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
export function GuessGame({ onSolved, className }: { onSolved?: () => void; className?: string }) {
  const t = useTranslations('demos.guess');
  const locale = useLocale();
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<State>('open');
  const [guess, setGuess] = useState('');
  const [wrong, setWrong] = useState<string>();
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
    if (Object.values(names).some((accepted) => accepted.toLowerCase() === answer.toLowerCase())) {
      setState('solved');
      onSolved?.();
    } else setWrong(answer);
    setGuess('');
  };

  return (
    <form onSubmit={submit} className={cn('mx-auto grid w-full max-w-sm gap-4', className)}>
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
      <p role='status' className='text-center text-sm text-muted-foreground'>
        {state === 'solved' && <strong className='text-foreground'>{t('solved', { name })}</strong>}
        {state === 'gaveUp' && <strong className='text-foreground'>{t('gaveUp', { name })}</strong>}
        {!over && (wrong ? t('wrong', { name: wrong.slice(0, 20) }) : t('ask'))}
      </p>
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
