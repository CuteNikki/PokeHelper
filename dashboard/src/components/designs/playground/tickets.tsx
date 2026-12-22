'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Composer, Line, Log } from '@/components/designs/playground/log';
import { useTrainer } from '@/components/designs/playground/trainer';
import { Box, BoxTitle, Mention, RICH } from '@/components/home/discord';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** How long the team takes for each of its answers, in milliseconds. */
const ANSWER = 1600;
/** Someone claims the ticket, then writes. */
const ANSWERS = 2;

/** Asks the team something, which opens a ticket that someone takes on. */
export function TicketsRoom() {
  const t = useTranslations('designs.playground.tickets');
  const { name, play } = useTrainer();
  const tYou = useTranslations('designs.playground');
  const you = name || tYou('you');
  const [question, setQuestion] = useState('');
  const [typed, setTyped] = useState('');
  const [answers, setAnswers] = useState(0);

  useEffect(() => {
    if (!question || answers === ANSWERS) return;
    const timer = setTimeout(() => setAnswers(answers + 1), ANSWER);
    return () => clearTimeout(timer);
  }, [question, answers]);

  return (
    <>
      <Log label={t('log')} count={question ? 1 + answers : 0}>
        {question ? (
          <>
            <Line from='bot' isNew>
              <Mention>{you}</Mention> <Mention>Staff</Mention>
              <Box className='max-w-md'>
                <BoxTitle>{t('thanks', { name: you })}</BoxTitle>
                <p className='mt-1 text-sm'>{t('soon')}</p>
                <p className='mt-3 text-sm font-semibold text-discord-heading'>{t('label')}</p>
                <p className='mt-1 border-l-4 border-discord-border pl-3 text-sm wrap-break-word'>{question}</p>
              </Box>
            </Line>
            {answers > 0 && (
              <Line from='bot' isNew>
                <Box bar='border-l-[#57f287]' className='w-fit max-w-md text-sm'>
                  {t.rich('claimed', RICH)}
                </Box>
              </Line>
            )}
            {answers > 1 && (
              <Line from='professor' isNew>
                {t('answer', { name: you })}
              </Line>
            )}
          </>
        ) : (
          <Line from='bot'>
            <Box className='max-w-md'>
              <BoxTitle>{t('title')}</BoxTitle>
              <p className='mt-1 text-sm'>{t('text')}</p>
            </Box>
          </Line>
        )}
      </Log>
      <Composer
        onSubmit={() => {
          if (question) {
            setQuestion('');
            setAnswers(0);
            return;
          }
          const next = typed.trim();
          if (!next) return;
          setQuestion(next);
          setTyped('');
          play('tickets');
        }}
      >
        {question ? (
          <Button size='lg' variant='outline' className='h-10 px-4'>
            {t('close')}
          </Button>
        ) : (
          <>
            <Input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              aria-label={t('label')}
              placeholder={t('label')}
              maxLength={120}
              autoComplete='off'
              className='h-10 min-w-0 flex-1'
            />
            <Button size='lg' className='h-10 px-4'>
              {t('open')}
            </Button>
          </>
        )}
      </Composer>
    </>
  );
}
