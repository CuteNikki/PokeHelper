'use client';

import { cn } from 'cn';
import Image from 'next/image';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** The Pokémon to guess, with their names in English and German, as the bot takes any language. */
const POKEMON = [
  { name: 'Gengar', picture: 'gengar', names: ['gengar'] },
  { name: 'Snorlax', picture: 'snorlax', names: ['snorlax', 'relaxo'] },
  { name: 'Eevee', picture: 'eevee', names: ['eevee', 'evoli'] },
  { name: 'Lapras', picture: 'lapras', names: ['lapras'] },
  { name: 'Lucario', picture: 'lucario', names: ['lucario'] },
];

/** How a game is going: still guessing, or over, with or without the answer. */
type State = 'open' | 'solved' | 'gaveUp';

/** The bot's guessing game, to play right here. */
export function GuessGame() {
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<State>('open');
  const [guess, setGuess] = useState('');
  const [wrong, setWrong] = useState<string>();
  const { name, names, picture } = POKEMON[index];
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
    if (names.includes(answer.toLowerCase())) setState('solved');
    else setWrong(answer);
    setGuess('');
  };

  return (
    <form onSubmit={submit} className='mx-auto grid w-full max-w-sm gap-4'>
      <div className='relative mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-2xl shadow-xl shadow-primary/10'>
        <Image src={`/pictures/guess-${picture}-hidden.webp`} fill sizes='24rem' alt='The silhouette of a Pokémon to guess' />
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
        {state === 'solved' && <strong className='text-foreground'>It&apos;s {name}! 🎉</strong>}
        {state === 'gaveUp' && <strong className='text-foreground'>It was {name}</strong>}
        {!over && (wrong ? <>It&apos;s not {wrong.slice(0, 20)}.</> : 'Guess its name')}
      </p>
      <div className='flex gap-2'>
        {over ? (
          <Button size='lg' className='flex-1'>
            Play again
          </Button>
        ) : (
          <>
            <Input
              value={guess}
              onChange={(event) => setGuess(event.target.value)}
              aria-label='Your guess'
              placeholder='Name'
              maxLength={20}
              className='h-9 bg-background'
            />
            <Button size='lg'>Guess</Button>
            <Button type='button' size='lg' variant='outline' onClick={() => setState('gaveUp')}>
              Give up
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
