'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Composer, Line, Log } from '@/components/designs/playground/log';
import { useTrainer } from '@/components/designs/playground/trainer';
import { Box, RICH } from '@/components/home/discord';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { parseCount } from '@/lib/discord/counting';

const LIVES = 3;
const START = 149;
/** How long someone else takes to count on, in milliseconds. */
const ANSWER = 1100;
/** Older messages are dropped, so they don't pile up. */
const KEPT = 30;

type Entry =
  { from: 'you' | 'mira' | 'professor'; text: string; isRight: boolean } | { from: 'bot'; kind: 'twice' | 'lost' | 'over'; count: number; lives: number };

interface Game {
  entries: Entry[];
  count: number;
  lives: number;
  last: 'you' | 'mira' | 'professor';
}

const NEW_GAME: Game = {
  entries: [
    { from: 'professor', text: '148', isRight: true },
    { from: 'mira', text: '149', isRight: true },
  ],
  count: START,
  lives: LIVES,
  last: 'mira',
};

/** What a number does to the game, by the bot's rules. Anything that isn't a number is just chatting. */
function countedBy(game: Game, from: Game['last'], text: string): Game {
  const add = (...entries: Entry[]) => [...game.entries, ...entries].slice(-KEPT);
  const number = parseCount(text, true);
  const isRight = number === game.count + 1 && game.last !== from;
  const said: Entry = { from, text, isRight };
  if (number === null) return { ...game, entries: add(said) };
  if (game.last === from) return { ...game, entries: add(said, { from: 'bot', kind: 'twice', count: game.count, lives: game.lives }) };
  if (isRight) return { ...game, entries: add(said), count: number, last: from };
  const lives = game.lives - 1;
  if (lives > 0) return { ...game, entries: add(said, { from: 'bot', kind: 'lost', count: game.count, lives }), lives };
  return { ...game, entries: add(said, { from: 'bot', kind: 'over', count: game.count, lives: LIVES }), count: 0, lives: LIVES };
}

const hearts = (lives: number) => '❤️'.repeat(lives) + '🖤'.repeat(LIVES - lives);

/** Counts together with whoever plays, by the bot's own rules, with math. */
export function CountingRoom() {
  const t = useTranslations('designs.playground.counting');
  const { play } = useTrainer();
  const [game, setGame] = useState(NEW_GAME);
  const [typed, setTyped] = useState('');
  const isYours = game.last !== 'you';

  // Someone else counts on, so it's their turn again
  useEffect(() => {
    if (isYours) return;
    const timer = setTimeout(
      () => setGame((current) => countedBy(current, (current.count + 1) % 2 === 0 ? 'professor' : 'mira', String(current.count + 1))),
      ANSWER,
    );
    return () => clearTimeout(timer);
  }, [isYours, game.count]);

  const say = (text: string) => {
    if (!text) return;
    const next = countedBy(game, 'you', text);
    setGame(next);
    setTyped('');
    if (next.last === 'you' && game.last !== 'you') play('counting');
  };

  return (
    <>
      <Log label={t('log')} count={game.entries.length + game.count}>
        {game.entries.map((entry, index) => (
          <Line key={index} from={entry.from} isNew={index === game.entries.length - 1 && game !== NEW_GAME}>
            {entry.from === 'bot' ? (
              <Box bar='border-l-discord-red' className='w-fit max-w-md text-sm'>
                {entry.kind !== 'twice' && <p>{t.rich(entry.kind, { ...RICH, count: entry.count })}</p>}
                {entry.kind === 'twice' ? (
                  t('twice')
                ) : (
                  <p>{t.rich(entry.kind === 'lost' ? 'lives' : 'next', { ...RICH, hearts: hearts(entry.lives), count: entry.lives })}</p>
                )}
              </Box>
            ) : (
              <p className='wrap-break-word'>
                {entry.text}
                {entry.isRight && (
                  <span role='img' aria-label={t('right')} className='ml-2'>
                    ✅
                  </span>
                )}
              </p>
            )}
          </Line>
        ))}
      </Log>
      <Composer onSubmit={() => say(typed.trim())}>
        <Input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-label={t('label')}
          placeholder={t('placeholder', { count: game.count })}
          maxLength={40}
          autoComplete='off'
          className='h-10 min-w-0 flex-1'
        />
        <Button size='lg' className='h-10 px-4'>
          {t('button')}
        </Button>
      </Composer>
    </>
  );
}
