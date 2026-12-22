'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Composer, Initial, Line, Log } from '@/components/designs/playground/log';
import { useTrainer } from '@/components/designs/playground/trainer';
import { Box, BoxTitle, RICH } from '@/components/home/discord';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const GREEN = 'border-l-[#57f287]';
/** The member before them was the fifth. */
const PLACE = 6;

function Welcome({ name, place, picture }: { name: string; place: number; picture?: string }) {
  const t = useTranslations('designs.playground.welcome');
  return (
    <Box bar={GREEN} className='flex max-w-md gap-3'>
      <div className='min-w-0 flex-1'>
        <BoxTitle>{t('title', { name })}</BoxTitle>
        <p className='mt-1 text-sm wrap-break-word'>{t.rich('text', { ...RICH, name, place })}</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
      {picture ? <img src={picture} alt='' className='size-16 shrink-0 object-contain' /> : <Initial name={name} className='size-16 text-3xl' />}
    </Box>
  );
}

/** Greets whoever says their name, like someone new on a server. */
export function WelcomeRoom() {
  const t = useTranslations('designs.playground.welcome');
  const { name, setName, play } = useTrainer();
  const [typed, setTyped] = useState('');

  return (
    <>
      <Log label={t('log')} count={name ? 5 : 2}>
        <Line from='bot'>
          <Welcome name='Mira' place={PLACE - 1} picture='/pictures/mira.webp' />
        </Line>
        <Line from='professor'>{t('hello', { name: 'Mira' })}</Line>
        {name && (
          <div key={name} className='grid gap-4'>
            <Line from='bot' isNew>
              <Welcome name={name} place={PLACE} />
            </Line>
            <Line from='mira' isNew>
              {t('hello', { name })}
            </Line>
          </div>
        )}
      </Log>
      <Composer
        onSubmit={() => {
          const next = typed.trim();
          if (!next || next === name) return;
          setName(next);
          setTyped('');
          play('welcome');
        }}
      >
        <Input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-label={t('label')}
          placeholder={t('placeholder')}
          maxLength={20}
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
